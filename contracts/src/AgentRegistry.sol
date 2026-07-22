// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IAgentRegistry} from "./interfaces/IAgentRegistry.sol";
import {IProtocolController} from "./interfaces/IProtocolController.sol";
import {Errors} from "./libraries/Errors.sol";

/// @notice Identity registry: maps an agent id to its controlling wallet,
/// metadata, and service endpoint, plus keeper-managed reputation flags.
contract AgentRegistry is IAgentRegistry {
    IProtocolController public immutable controller;

    mapping(uint256 => Agent) public agents;
    mapping(address => uint256) public agentIdOf;
    uint256 public nextAgentId = 1;

    modifier onlyKeeper() {
        if (!controller.hasRole(controller.KEEPER_ROLE(), msg.sender)) revert Errors.NotKeeper();
        _;
    }

    modifier onlyAgentOwner(uint256 id) {
        if (msg.sender != agents[id].wallet) revert Errors.NotAgentOwner();
        _;
    }

    constructor(address controller_) {
        controller = IProtocolController(controller_);
    }

    function register(address agentWallet, string calldata metadataURI, string calldata endpoint)
        external
        returns (uint256 agentId)
    {
        if (msg.sender != agentWallet) revert Errors.NotAgentOwner();

        agentId = nextAgentId++;
        agents[agentId] = Agent({
            wallet: agentWallet,
            metadataURI: metadataURI,
            endpoint: endpoint,
            registeredAt: uint64(block.timestamp),
            frozen: false,
            delinquent: false
        });
        agentIdOf[agentWallet] = agentId;

        emit AgentRegistered(agentId, agentWallet, endpoint);
    }

    function setEndpoint(uint256 id, string calldata endpoint) external onlyAgentOwner(id) {
        agents[id].endpoint = endpoint;
    }

    function setFrozen(uint256 id, bool v) external onlyKeeper {
        agents[id].frozen = v;
        emit AgentFlagged(id, v, agents[id].delinquent);
    }

    function setDelinquent(uint256 id, bool v) external onlyKeeper {
        agents[id].delinquent = v;
        emit AgentFlagged(id, agents[id].frozen, v);
    }

    function isActive(uint256 id) external view returns (bool) {
        Agent storage a = agents[id];
        return a.wallet != address(0) && !a.frozen;
    }

    function getAgent(uint256 id) external view returns (Agent memory) {
        return agents[id];
    }
}
