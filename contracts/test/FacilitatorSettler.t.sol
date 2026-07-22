// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Fixtures} from "./helpers/Fixtures.sol";
import {Errors} from "../src/libraries/Errors.sol";
import {RepaymentRouter} from "../src/RepaymentRouter.sol";
import {ICreditLine} from "../src/interfaces/ICreditLine.sol";

contract FacilitatorSettlerTest is Fixtures {
    uint256 internal payerKey = 0xA11CE;
    address internal payer;
    address internal lp1 = makeAddr("lp1");
    address internal agentWallet = makeAddr("agentWallet");
    uint256 internal agentId;

    function setUp() public {
        setUpFixtures();
        fundLP(lp1, 100_000e6);
        payer = vm.addr(payerKey);
        usdc.mint(payer, 1_000e6);

        agentId = registerAgent(agentWallet);
        seedScore(agentId, 700, 1_000e6, 3);

        vm.prank(agentWallet);
        creditLine.draw(agentId, 400e6); // debt = 400e6, default skimBps = 5000 (50%)
    }

    function _expectedSplit(uint256 value) internal view returns (uint256 skim, uint256 forwarded) {
        uint256 debt = creditLine.currentDebt(agentId);
        skim = (value * creditLine.getPosition(agentId).skimBps) / 10_000;
        if (skim > debt) skim = debt;
        forwarded = value - skim;
    }

    function test_settleAndRoute_happyPath_routesThroughReceiveAndSplit() public {
        bytes32 nonce = keccak256("settle-1");
        uint256 value = 300e6;
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, address(settler), value, 0, block.timestamp + 1 hours, nonce);

        uint256 debtBefore = creditLine.currentDebt(agentId);
        uint256 agentBalanceBefore = usdc.balanceOf(agentWallet); // already holds 400e6 from setUp's draw()
        (uint256 expectedSkim, uint256 expectedForwarded) = _expectedSplit(value);

        vm.expectEmit(true, false, false, true, address(router));
        emit RepaymentRouter.EarningsRouted(agentId, value, expectedSkim, expectedForwarded);

        settler.settleAndRoute(agentId, payer, value, 0, block.timestamp + 1 hours, nonce, v, r, s);

        assertEq(creditLine.currentDebt(agentId), debtBefore - expectedSkim);
        assertEq(usdc.balanceOf(agentWallet), agentBalanceBefore + expectedForwarded);
        assertEq(usdc.balanceOf(address(settler)), 0); // never holds custody past the atomic call
        assertTrue(usdc.authorizationState(payer, nonce));
    }

    function test_settleAndRoute_revertsOnReplay() public {
        bytes32 nonce = keccak256("settle-2");
        uint256 value = 100e6;
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, address(settler), value, 0, block.timestamp + 1 hours, nonce);

        settler.settleAndRoute(agentId, payer, value, 0, block.timestamp + 1 hours, nonce, v, r, s);

        vm.expectRevert();
        settler.settleAndRoute(agentId, payer, value, 0, block.timestamp + 1 hours, nonce, v, r, s);
    }

    function test_settleAndRoute_revertsOnExpiredAuthorization() public {
        bytes32 nonce = keccak256("settle-3");
        uint256 validBefore = block.timestamp + 1 hours;
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, address(settler), 100e6, 0, validBefore, nonce);

        vm.warp(validBefore + 1);

        vm.expectRevert();
        settler.settleAndRoute(agentId, payer, 100e6, 0, validBefore, nonce, v, r, s);
    }

    function test_settleAndRoute_revertsOnNotYetValidAuthorization() public {
        bytes32 nonce = keccak256("settle-4");
        uint256 validAfter = block.timestamp + 1 days;
        (uint8 v, bytes32 r, bytes32 s) = signReceiveAuthorization(
            payerKey, payer, address(settler), 100e6, validAfter, block.timestamp + 2 days, nonce
        );

        vm.expectRevert();
        settler.settleAndRoute(agentId, payer, 100e6, validAfter, block.timestamp + 2 days, nonce, v, r, s);
    }

    function test_settleAndRoute_revertsOnWrongSignature() public {
        uint256 wrongKey = 0xB0B;
        bytes32 nonce = keccak256("settle-5");
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(wrongKey, payer, address(settler), 100e6, 0, block.timestamp + 1 hours, nonce);

        vm.expectRevert();
        settler.settleAndRoute(agentId, payer, 100e6, 0, block.timestamp + 1 hours, nonce, v, r, s);
    }

    function test_settleAndRoute_revertsOnZeroValue() public {
        bytes32 nonce = keccak256("settle-6");
        (uint8 v, bytes32 r, bytes32 s) =
            signReceiveAuthorization(payerKey, payer, address(settler), 0, 0, block.timestamp + 1 hours, nonce);

        vm.expectRevert(Errors.ZeroAmount.selector);
        settler.settleAndRoute(agentId, payer, 0, 0, block.timestamp + 1 hours, nonce, v, r, s);
    }
}
