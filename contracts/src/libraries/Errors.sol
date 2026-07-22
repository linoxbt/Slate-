// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

library Errors {
    error NotKeeper();
    error NotRouter();
    error AgentFrozen();
    error OverLimit();
    error StaleScore();
    error ZeroAmount();
    error PositionInactive();
    error NotAgentOwner();
    error Paused();
}
