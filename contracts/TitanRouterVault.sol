// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./TitanInterfaces.sol";

/// @title TitanRouterVault
/// @notice Origin & destination trading vault enforcing surgical per-spender quarantine
///         triggered by TitanReactiveBrain on Reactive Omni (~1s finality).
///         Authorizes BOTH `msg.sender == callbackProxy` AND `callbackSender == address(TitanReactiveBrain)`.
contract TitanRouterVault is IPayer {
    address public owner;
    address public callbackProxy;
    address public authorizedCallbackSender;

    mapping(address => uint256) public balances;
    uint256 public totalUserDeposits;
    uint256 public callbackReserve;

    mapping(address => bool) public verifiedSpenders;
    mapping(address => bool) public quarantinedSpenders;
    mapping(address => int256) public quarantineScore;
    mapping(address => uint256) public quarantineTimestamp;

    uint256 public totalNormalFlows;
    uint256 public totalBlockedDrains;
    uint256 public totalSavedAmount;

    event FlowExecuted(
        address indexed user,
        address indexed spender,
        uint256 amount,
        bool isVerifiedSpender,
        uint256 timestamp
    );

    event SpenderQuarantined(
        address indexed spender,
        int256 riskScore,
        uint256 uniqueVictims,
        uint256 timestamp
    );

    event DrainBlocked(
        address indexed victim,
        address indexed spender,
        uint256 savedAmount
    );

    event SpenderReleased(address indexed spender);
    event VerifiedSpenderSet(address indexed spender, bool verified);
    event CallbackReserveFunded(address indexed funder, uint256 amount);
    event CallbackFeePaid(address indexed proxy, uint256 amount);

    error UnauthorizedCaller();
    error UnauthorizedCallbackSender(address actual, address expected);
    error InsufficientBalance();
    error InsufficientCallbackReserve();
    error SpenderIsQuarantined(address spender, int256 score);
    error ZeroAmount();

    modifier onlyOwner() {
        if (msg.sender != owner) revert UnauthorizedCaller();
        _;
    }

    modifier onlyAuthorizedCallback(address callbackSender_) {
        if (msg.sender != callbackProxy) revert UnauthorizedCaller();
        if (
            authorizedCallbackSender != address(0) &&
            callbackSender_ != authorizedCallbackSender
        ) {
            revert UnauthorizedCallbackSender(callbackSender_, authorizedCallbackSender);
        }
        _;
    }

    constructor(address _callbackProxy, address _authorizedCallbackSender) payable {
        owner = msg.sender;
        callbackProxy = _callbackProxy;
        authorizedCallbackSender = _authorizedCallbackSender;
        if (msg.value > 0) {
            callbackReserve += msg.value;
            emit CallbackReserveFunded(msg.sender, msg.value);
        }
    }

    /// @notice Direct ETH transfers top up the segregated callback gas reserve.
    receive() external payable {
        callbackReserve += msg.value;
        emit CallbackReserveFunded(msg.sender, msg.value);
    }

    function fundCallbackReserve() external payable {
        if (msg.value == 0) revert ZeroAmount();
        callbackReserve += msg.value;
        emit CallbackReserveFunded(msg.sender, msg.value);
    }

    /// @notice Reactive Network IPayer fee settlement. Draws ONLY from segregated `callbackReserve`.
    function pay(uint256 amount) external override {
        if (msg.sender != callbackProxy) revert UnauthorizedCaller();
        if (amount > callbackReserve) revert InsufficientCallbackReserve();
        callbackReserve -= amount;
        (bool ok, ) = payable(callbackProxy).call{value: amount}("");
        require(ok, "Callback fee transfer failed");
        emit CallbackFeePaid(callbackProxy, amount);
    }

    function coverDebt() external {
        uint256 owed = IPayable(callbackProxy).debt(address(this));
        if (owed == 0) return;
        if (owed > callbackReserve) revert InsufficientCallbackReserve();
        callbackReserve -= owed;
        (bool ok, ) = payable(callbackProxy).call{value: owed}("");
        require(ok, "Cover debt failed");
        emit CallbackFeePaid(callbackProxy, owed);
    }

    function deposit() external payable {
        if (msg.value == 0) revert ZeroAmount();
        balances[msg.sender] += msg.value;
        totalUserDeposits += msg.value;
    }

    function withdraw(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        if (balances[msg.sender] < amount) revert InsufficientBalance();
        balances[msg.sender] -= amount;
        totalUserDeposits -= amount;
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        require(ok, "Withdraw failed");
    }

    function setVerifiedSpender(address spender, bool verified) external onlyOwner {
        verifiedSpenders[spender] = verified;
        emit VerifiedSpenderSet(spender, verified);
    }

    /// @notice Execute a swap/transfer to a router or spender.
    ///         If `spender` was surgically quarantined by Titan on Reactive Omni,
    ///         only that spender reverts while legitimate routers remain 100% live.
    function executeFlow(address spender, uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        if (quarantinedSpenders[spender]) {
            totalBlockedDrains += 1;
            totalSavedAmount += amount;
            emit DrainBlocked(msg.sender, spender, amount);
            revert SpenderIsQuarantined(spender, quarantineScore[spender]);
        }
        if (balances[msg.sender] < amount) revert InsufficientBalance();

        balances[msg.sender] -= amount;
        totalUserDeposits -= amount;
        totalNormalFlows += 1;

        (bool ok, ) = payable(spender).call{value: amount}("");
        require(ok, "Transfer failed");

        emit FlowExecuted(
            msg.sender,
            spender,
            amount,
            verifiedSpenders[spender],
            block.timestamp
        );
    }

    /// @notice Authenticated cross-chain callback invoked by Reactive Omni Callback Proxy.
    ///         First arg is overwritten by Reactive Network with the Reactive Contract address.
    function quarantineSpender(
        address callbackSender_,
        address spender,
        int256 riskScore,
        uint256 uniqueVictims
    ) external onlyAuthorizedCallback(callbackSender_) {
        if (!quarantinedSpenders[spender]) {
            quarantinedSpenders[spender] = true;
            quarantineScore[spender] = riskScore;
            quarantineTimestamp[spender] = block.timestamp;
            emit SpenderQuarantined(spender, riskScore, uniqueVictims, block.timestamp);
        }
    }

    function releaseQuarantine(address spender) external onlyOwner {
        quarantinedSpenders[spender] = false;
        quarantineScore[spender] = 0;
        emit SpenderReleased(spender);
    }
}
