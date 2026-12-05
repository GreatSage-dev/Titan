// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./TitanInterfaces.sol";

/// @title TitanReactiveBrain
/// @notice Unified-state Reactive Omni smart contract running a deterministic
///         quantized 4 -> 6 -> 1 ReLU MLP directly inside `react(LogRecord)`.
///         Requests cross-chain callbacks via official Omni `ISystemContract.requestCallbackV_1_0`.
contract TitanReactiveBrain is IReactive, IPayer {
    uint256 public constant REACTIVE_IGNORE =
        0xa65f96fc951c35ead38878e0f0b7a3c744a6f5ccc1476b313353ce31712313ad;
    uint64 public constant CALLBACK_GAS_LIMIT = 1_000_000;
    uint256 public constant FLOW_EXECUTED_TOPIC_0 =
        uint256(keccak256("FlowExecuted(address,address,uint256,bool,uint256)"));

    /// @notice Scale = 1000 fixed-point; score >= 700 triggers surgical quarantine
    int256 public constant RISK_THRESHOLD = 700;
    uint256 public constant WINDOW_SECONDS = 30;
    uint256 public constant MAX_OUTFLOW_NORM = 1 ether;

    address public immutable owner;
    address public immutable systemContract;
    uint256 public originChainId;
    address public originVault;

    uint256[] public destinationChainIds;
    address[] public destinationVaults;

    struct SpenderWindow {
        uint256 windowStart;
        uint256 lastEventTime;
        uint256 uniqueVictimCount;
        uint256 totalOutflow;
        uint256 windowEpoch;
        bool quarantined;
        int256 lastRiskScore;
    }

    mapping(address => SpenderWindow) public spenderStats;
    mapping(address => mapping(uint256 => mapping(address => bool))) public seenInEpoch;

    uint256 public totalEvaluations;
    uint256 public totalQuarantinesDispatched;

    event FlowScored(
        address indexed spender,
        address indexed user,
        uint256 uniqueVictims,
        int256 riskScore,
        bool quarantined
    );

    event Subscribed(uint256 indexed chainId, address indexed originContract, uint256 topic0);
    event QuarantineReset(address indexed spender);

    error UnauthorizedCaller();
    error InsufficientFunds();

    modifier onlyOwner() {
        if (msg.sender != owner) revert UnauthorizedCaller();
        _;
    }

    modifier onlySystem() {
        if (systemContract != address(0) && msg.sender != systemContract) {
            revert UnauthorizedCaller();
        }
        _;
    }

    /// @dev Deterministic quantized weights (scale = 1000) for 4 -> 6 -> 1 ReLU MLP.
    function _scoreMLP(
        int256 x0,
        int256 x1,
        int256 x2,
        int256 x3
    ) public pure returns (int256 score, int256[6] memory hidden) {
        hidden[0] = _relu((900 * x0 + 250 * x1 + 950 * x2 + 300 * x3) / 1000 - 1100);
        hidden[1] = _relu((450 * x0 + 200 * x1 + 850 * x2 + 700 * x3) / 1000 - 950);
        hidden[2] = _relu((700 * x0 + 800 * x1 + 500 * x2 + 250 * x3) / 1000 - 1050);
        hidden[3] = _relu((300 * x0 + 300 * x1 - 1200 * x2 + 200 * x3) / 1000 + 200);
        hidden[4] = _relu((-800 * x0 + 100 * x1 + 600 * x2 - 200 * x3) / 1000 + 350);
        hidden[5] = _relu((1100 * x0 + 400 * x1 + 700 * x2 + 500 * x3) / 1000 - 1500);

        score =
            (720 * hidden[0] +
                480 * hidden[1] +
                520 * hidden[2] -
                900 * hidden[3] -
                550 * hidden[4] +
                850 * hidden[5]) /
            1000 +
            120;

        if (score < 0) score = 0;
        if (score > 1000) score = 1000;
    }

    function _relu(int256 v) internal pure returns (int256) {
        return v > 0 ? v : int256(0);
    }

    constructor(address _systemContract) payable {
        owner = msg.sender;
        systemContract = _systemContract;
    }

    receive() external payable {}

    /// @notice Step 3 of Reactive Omni deployment: wire Origin/Destinations after Vault is deployed with address(this)
    function configureAndSubscribe(
        uint256 _originChainId,
        address _originVault,
        uint256[] memory _destChainIds,
        address[] memory _destVaults,
        bool _subscribeNow
    ) external onlyOwner {
        require(_originVault != address(0), "Invalid origin vault");
        require(_destChainIds.length == _destVaults.length && _destChainIds.length > 0, "Invalid destinations");

        originChainId = _originChainId;
        originVault = _originVault;
        destinationChainIds = _destChainIds;
        destinationVaults = _destVaults;

        if (_subscribeNow && systemContract != address(0)) {
            ISystemContract(systemContract).subscribe(
                _originChainId,
                _originVault,
                FLOW_EXECUTED_TOPIC_0,
                REACTIVE_IGNORE,
                REACTIVE_IGNORE,
                REACTIVE_IGNORE
            );
            emit Subscribed(_originChainId, _originVault, FLOW_EXECUTED_TOPIC_0);
        }
    }

    function resetSpenderState(address spender) external onlyOwner {
        SpenderWindow storage w = spenderStats[spender];
        w.windowEpoch += 1;
        w.windowStart = 0;
        w.lastEventTime = 0;
        w.uniqueVictimCount = 0;
        w.totalOutflow = 0;
        w.quarantined = false;
        w.lastRiskScore = 0;
        emit QuarantineReset(spender);
    }

    function pay(uint256 amount) external override onlySystem {
        if (address(this).balance < amount) revert InsufficientFunds();
        (bool ok, ) = payable(systemContract).call{value: amount}("");
        require(ok, "System payment failed");
    }

    function coverDebt() external {
        require(systemContract != address(0), "No system contract");
        uint256 owed = ISystemContract(systemContract).debt(address(this));
        if (owed == 0) return;
        if (address(this).balance < owed) revert InsufficientFunds();
        (bool ok, ) = payable(systemContract).call{value: owed}("");
        require(ok, "Cover debt failed");
    }

    /// @notice Reactive Omni entrypoint invoked automatically on every FlowExecuted log.
    function react(LogRecord calldata log) external override onlySystem {
        if (log.topic_0 != FLOW_EXECUTED_TOPIC_0) return;
        if (log._contract != originVault) return;

        address user = address(uint160(log.topic_1));
        address spender = address(uint160(log.topic_2));
        (uint256 amount, bool isVerifiedSpender, uint256 eventTs) = abi.decode(
            log.data,
            (uint256, bool, uint256)
        );

        SpenderWindow storage w = spenderStats[spender];

        if (w.windowStart == 0 || eventTs > w.windowStart + WINDOW_SECONDS) {
            w.windowEpoch += 1;
            w.windowStart = eventTs;
            w.lastEventTime = eventTs;
            w.uniqueVictimCount = 0;
            w.totalOutflow = 0;
        }

        if (!seenInEpoch[spender][w.windowEpoch][user]) {
            seenInEpoch[spender][w.windowEpoch][user] = true;
            w.uniqueVictimCount += 1;
        }

        uint256 dt = eventTs >= w.lastEventTime ? (eventTs - w.lastEventTime) : 0;
        w.lastEventTime = eventTs;
        w.totalOutflow += amount;

        int256 x0 = int256(w.uniqueVictimCount > 4 ? 1000 : w.uniqueVictimCount * 250);
        uint256 outflowScaled = (w.totalOutflow * 1000) / MAX_OUTFLOW_NORM;
        int256 x1 = int256(outflowScaled > 1000 ? 1000 : outflowScaled);
        int256 x2 = isVerifiedSpender ? int256(0) : int256(1000);
        int256 x3 = w.uniqueVictimCount <= 1
            ? int256(150)
            : int256(dt >= 15 ? 100 : (1000 - (dt * 60)));

        (int256 riskScore, ) = _scoreMLP(x0, x1, x2, x3);
        w.lastRiskScore = riskScore;
        totalEvaluations += 1;

        bool shouldQuarantine = !w.quarantined &&
            riskScore >= RISK_THRESHOLD &&
            !isVerifiedSpender &&
            w.uniqueVictimCount >= 3;

        if (shouldQuarantine) {
            w.quarantined = true;
            totalQuarantinesDispatched += 1;

            bytes memory payload = abi.encodeWithSignature(
                "quarantineSpender(address,address,int256,uint256)",
                address(0),
                spender,
                riskScore,
                w.uniqueVictimCount
            );

            for (uint256 i = 0; i < destinationChainIds.length; i++) {
                if (systemContract != address(0)) {
                    ISystemContract(systemContract).requestCallbackV_1_0(
                        ISystemContract.CallbackConfiguration_V_1_0({
                            chainId: destinationChainIds[i],
                            recipient: destinationVaults[i],
                            gasLimit: CALLBACK_GAS_LIMIT,
                            payload: payload
                        })
                    );
                }
                emit Callback(
                    destinationChainIds[i],
                    destinationVaults[i],
                    CALLBACK_GAS_LIMIT,
                    payload
                );
            }
        }

        emit FlowScored(spender, user, w.uniqueVictimCount, riskScore, w.quarantined);
    }

    function inspectScore(
        uint256 uniqueVictims,
        uint256 totalOutflowWei,
        bool isVerifiedSpender,
        uint256 deltaSeconds
    ) external pure returns (int256 score, int256[6] memory hidden) {
        int256 x0 = int256(uniqueVictims > 4 ? 1000 : uniqueVictims * 250);
        uint256 outflowScaled = (totalOutflowWei * 1000) / MAX_OUTFLOW_NORM;
        int256 x1 = int256(outflowScaled > 1000 ? 1000 : outflowScaled);
        int256 x2 = isVerifiedSpender ? int256(0) : int256(1000);
        int256 x3 = uniqueVictims <= 1
            ? int256(150)
            : int256(deltaSeconds >= 15 ? 100 : (1000 - (deltaSeconds * 60)));
        return _scoreMLP(x0, x1, x2, x3);
    }
}
