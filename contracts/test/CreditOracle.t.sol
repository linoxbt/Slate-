// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {ProtocolController} from "../src/ProtocolController.sol";
import {CreditOracle} from "../src/CreditOracle.sol";
import {ICreditOracle} from "../src/interfaces/ICreditOracle.sol";
import {Errors} from "../src/libraries/Errors.sol";

contract CreditOracleTest is Test {
    ProtocolController controller;
    CreditOracle oracle;

    address admin = makeAddr("admin");
    address keeper = makeAddr("keeper");
    address stranger = makeAddr("stranger");

    function setUp() public {
        controller = new ProtocolController(admin);
        oracle = new CreditOracle(address(controller));

        bytes32 keeperRole = controller.KEEPER_ROLE();
        vm.prank(admin);
        controller.grantRole(keeperRole, keeper);
    }

    function _postOne(uint256 agentId, uint16 score, uint96 limit, uint8 rating) internal {
        uint256[] memory ids = new uint256[](1);
        ids[0] = agentId;
        ICreditOracle.Score[] memory scores = new ICreditOracle.Score[](1);
        scores[0] =
            ICreditOracle.Score({score: score, limit: limit, rating: rating, memoHash: keccak256("m"), epoch: 0});

        vm.prank(keeper);
        oracle.postScores(ids, scores);
    }

    function test_postScores_onlyKeeper_andStoresScore() public {
        _postOne(1, 700, 1000e6, 3);
        ICreditOracle.Score memory s = oracle.getScore(1);
        assertEq(s.score, 700);
        assertEq(s.limit, 1000e6);
        assertEq(s.epoch, 1);
    }

    function test_postScores_revertsForNonKeeper() public {
        uint256[] memory ids = new uint256[](1);
        ids[0] = 1;
        ICreditOracle.Score[] memory scores = new ICreditOracle.Score[](1);
        scores[0] = ICreditOracle.Score({score: 1, limit: 1, rating: 0, memoHash: bytes32(0), epoch: 0});

        vm.prank(stranger);
        vm.expectRevert(Errors.NotKeeper.selector);
        oracle.postScores(ids, scores);
    }

    function test_postScores_bumpsEpochEachCall() public {
        _postOne(1, 700, 1000e6, 3);
        assertEq(oracle.currentEpoch(), 1);

        _postOne(1, 720, 1200e6, 2);
        assertEq(oracle.currentEpoch(), 2);
    }

    function test_limitOf() public {
        _postOne(5, 650, 500e6, 4);
        assertEq(oracle.limitOf(5), 500e6);
    }

    function test_isFresh_trueWithinWindow() public {
        _postOne(1, 700, 1000e6, 3); // epoch 1
        assertTrue(oracle.isFresh(1, 2));
    }

    function test_isFresh_falseWhenNeverPosted() public view {
        assertFalse(oracle.isFresh(999, 100));
    }

    function test_isFresh_falseWhenStale() public {
        _postOne(1, 700, 1000e6, 3); // epoch 1
        _postOne(2, 700, 1000e6, 3); // epoch 2
        _postOne(2, 700, 1000e6, 3); // epoch 3
        _postOne(2, 700, 1000e6, 3); // epoch 4

        assertFalse(oracle.isFresh(1, 2));
    }
}
