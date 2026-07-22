// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface ICreditOracle {
    struct Score {
        uint16 score;
        uint96 limit;
        uint8 rating;
        bytes32 memoHash;
        uint64 epoch;
    }

    event ScorePosted(uint256 indexed id, uint16 score, uint96 limit, uint8 rating, uint64 epoch);

    function postScores(uint256[] calldata ids, Score[] calldata s) external;

    function getScore(uint256 id) external view returns (Score memory);
    function limitOf(uint256 id) external view returns (uint96);
    function isFresh(uint256 id, uint64 maxAge) external view returns (bool);
    function currentEpoch() external view returns (uint64);
}
