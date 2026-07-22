// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface ICreditLine {
    struct Position {
        uint128 principal;
        uint256 indexSnapshot;
        uint64 openedAt;
        uint16 skimBps;
        bool active;
    }

    event Drawn(uint256 indexed agentId, uint256 amount, uint256 newDebt);
    event Repaid(uint256 indexed agentId, uint256 principal, uint256 interest, uint256 remainingDebt);
    event Frozen(uint256 indexed agentId);
    event Liquidated(uint256 indexed agentId, uint256 loss);

    function draw(uint256 agentId, uint256 amount) external;
    function repay(uint256 agentId, uint256 amount) external;
    function freeze(uint256 agentId) external;
    function liquidate(uint256 agentId) external;
    function setSkim(uint256 agentId, uint16 bps) external;

    function currentDebt(uint256 agentId) external view returns (uint256);
    function health(uint256 agentId) external view returns (uint256 utilBps);
    function getPosition(uint256 agentId) external view returns (Position memory);
}
