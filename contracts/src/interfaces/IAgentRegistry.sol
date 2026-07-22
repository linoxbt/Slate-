// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface IAgentRegistry {
    struct Agent {
        address wallet;
        string metadataURI;
        string endpoint;
        uint64 registeredAt;
        bool frozen;
        bool delinquent;
    }

    event AgentRegistered(uint256 indexed id, address indexed wallet, string endpoint);
    event AgentFlagged(uint256 indexed id, bool frozen, bool delinquent);

    function register(address agentWallet, string calldata metadataURI, string calldata endpoint)
        external
        returns (uint256 agentId);
    function setEndpoint(uint256 id, string calldata endpoint) external;
    function setFrozen(uint256 id, bool v) external;
    function setDelinquent(uint256 id, bool v) external;

    function isActive(uint256 id) external view returns (bool);
    function getAgent(uint256 id) external view returns (Agent memory);
    function agentIdOf(address wallet) external view returns (uint256);
}
