// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Standard Reactive Network LogRecord emitted from subscribed origin chains
struct LogRecord {
    uint256 chain_id;
    address _contract;
    uint256 topic_0;
    uint256 topic_1;
    uint256 topic_2;
    uint256 topic_3;
    bytes data;
    uint256 block_number;
    uint256 op_code;
    uint256 block_hash;
    uint256 tx_hash;
    uint256 log_index;
}

/// @notice Reactive Network fee payer interface required by SystemContract & CallbackProxy
interface IPayer {
    function pay(uint256 amount) external;
}

/// @notice Reactive Network debt query interface implemented by SystemContract & CallbackProxy
interface IPayable {
    function debt(address _contract) external view returns (uint256);
}

interface ISystemContract is IPayable {
    enum CallbackVersion {
        V_1_0
    }

    struct CallbackConfiguration_V_1_0 {
        uint256 chainId;
        address recipient;
        uint64 gasLimit;
        bytes payload;
    }

    function subscribe(
        uint256 chain_id,
        address _contract,
        uint256 topic_0,
        uint256 topic_1,
        uint256 topic_2,
        uint256 topic_3
    ) external;

    function unsubscribe(
        uint256 chain_id,
        address _contract,
        uint256 topic_0,
        uint256 topic_1,
        uint256 topic_2,
        uint256 topic_3
    ) external;

    function requestCallback(CallbackVersion version_, bytes memory config_) external;

    function requestCallbackV_1_0(CallbackConfiguration_V_1_0 memory config_) external;
}

interface IReactive {
    event Callback(
        uint256 indexed chain_id,
        address indexed _contract,
        uint64 indexed gas_limit,
        bytes payload
    );

    function react(LogRecord calldata log) external;
}
