// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ICreditOracle} from "./interfaces/ICreditOracle.sol";
import {IProtocolController} from "./interfaces/IProtocolController.sol";
import {Errors} from "./libraries/Errors.sol";

/// @notice The trust anchor: keeper-signed score/limit/rating/memoHash per
/// agent, posted once per epoch from the off-chain scoring engine.
contract CreditOracle is ICreditOracle {
    IProtocolController public immutable controller;

    mapping(uint256 => Score) public scoreOf;
    uint64 public currentEpoch;

    modifier onlyKeeper() {
        if (!controller.hasRole(controller.KEEPER_ROLE(), msg.sender)) revert Errors.NotKeeper();
        _;
    }

    constructor(address controller_) {
        controller = IProtocolController(controller_);
    }

    function postScores(uint256[] calldata ids, Score[] calldata s) external onlyKeeper {
        require(ids.length == s.length, "length mismatch");
        currentEpoch += 1;
        for (uint256 i = 0; i < ids.length; i++) {
            Score memory sc = s[i];
            sc.epoch = currentEpoch;
            scoreOf[ids[i]] = sc;
            emit ScorePosted(ids[i], sc.score, sc.limit, sc.rating, sc.epoch);
        }
    }

    function getScore(uint256 id) external view returns (Score memory) {
        return scoreOf[id];
    }

    function limitOf(uint256 id) external view returns (uint96) {
        return scoreOf[id].limit;
    }

    function isFresh(uint256 id, uint64 maxAge) external view returns (bool) {
        uint64 epoch = scoreOf[id].epoch;
        if (epoch == 0) return false;
        return currentEpoch - epoch <= maxAge;
    }
}
