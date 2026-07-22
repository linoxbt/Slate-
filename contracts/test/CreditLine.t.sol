// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Fixtures} from "./helpers/Fixtures.sol";
import {Errors} from "../src/libraries/Errors.sol";
import {ICreditLine} from "../src/interfaces/ICreditLine.sol";

contract CreditLineTest is Fixtures {
    address lp1 = makeAddr("lp1");
    address agentWallet = makeAddr("agentWallet");
    uint256 agentId;

    function setUp() public {
        setUpFixtures();
        fundLP(lp1, 100_000e6);
        agentId = registerAgent(agentWallet);
    }

    function test_draw_revertsIfAgentNotActive() public {
        vm.prank(agentWallet);
        vm.expectRevert(Errors.AgentFrozen.selector);
        creditLine.draw(999, 100e6); // unregistered -> isActive() false
    }

    function test_draw_revertsIfScoreStale() public {
        vm.prank(agentWallet);
        vm.expectRevert(Errors.StaleScore.selector);
        creditLine.draw(agentId, 100e6); // never scored
    }

    function test_draw_revertsIfOverLimit() public {
        seedScore(agentId, 700, 1_000e6, 3);

        vm.prank(agentWallet);
        vm.expectRevert(Errors.OverLimit.selector);
        creditLine.draw(agentId, 2_000e6);
    }

    function test_draw_revertsOnZeroAmount() public {
        seedScore(agentId, 700, 1_000e6, 3);

        vm.prank(agentWallet);
        vm.expectRevert(Errors.ZeroAmount.selector);
        creditLine.draw(agentId, 0);
    }

    function test_draw_happyPath() public {
        seedScore(agentId, 700, 1_000e6, 3);

        vm.prank(agentWallet);
        creditLine.draw(agentId, 400e6);

        assertEq(usdc.balanceOf(agentWallet), 400e6);
        assertEq(creditLine.currentDebt(agentId), 400e6);

        ICreditLine.Position memory pos = creditLine.getPosition(agentId);
        assertTrue(pos.active);
        assertEq(pos.principal, 400e6);
    }

    function test_draw_revertsWhenPaused() public {
        seedScore(agentId, 700, 1_000e6, 3);

        bytes32 pauserRole = controller.PAUSER_ROLE();
        vm.prank(admin);
        controller.grantRole(pauserRole, admin);
        vm.prank(admin);
        controller.pause();

        vm.prank(agentWallet);
        vm.expectRevert(Errors.Paused.selector);
        creditLine.draw(agentId, 100e6);
    }

    function test_repay_onlyRouter() public {
        seedScore(agentId, 700, 1_000e6, 3);
        vm.prank(agentWallet);
        creditLine.draw(agentId, 400e6);

        vm.prank(agentWallet);
        vm.expectRevert(Errors.NotRouter.selector);
        creditLine.repay(agentId, 100e6);
    }

    function test_repay_viaRouter_reducesDebt() public {
        seedScore(agentId, 700, 1_000e6, 3);
        vm.prank(agentWallet);
        creditLine.draw(agentId, 400e6);

        usdc.mint(address(router), 200e6);
        vm.startPrank(address(router));
        usdc.approve(address(creditLine), 200e6);
        creditLine.repay(agentId, 200e6);
        vm.stopPrank();

        assertEq(creditLine.currentDebt(agentId), 200e6);
    }

    function test_repay_clearingDebt_deactivatesPosition() public {
        seedScore(agentId, 700, 1_000e6, 3);
        vm.prank(agentWallet);
        creditLine.draw(agentId, 400e6);

        usdc.mint(address(router), 400e6);
        vm.startPrank(address(router));
        usdc.approve(address(creditLine), 400e6);
        creditLine.repay(agentId, 400e6);
        vm.stopPrank();

        ICreditLine.Position memory pos = creditLine.getPosition(agentId);
        assertFalse(pos.active);
        assertEq(pos.principal, 0);
    }

    function test_repay_revertsOnInactivePosition() public {
        // Never drawn -> position was never activated.
        usdc.mint(address(router), 100e6);
        vm.startPrank(address(router));
        usdc.approve(address(creditLine), 100e6);
        vm.expectRevert(Errors.PositionInactive.selector);
        creditLine.repay(agentId, 100e6);
        vm.stopPrank();
    }

    function test_liquidate_revertsOnInactivePosition() public {
        vm.prank(keeper);
        vm.expectRevert(Errors.PositionInactive.selector);
        creditLine.liquidate(agentId);
    }

    function test_freeze_onlyKeeper() public {
        vm.prank(agentWallet);
        vm.expectRevert(Errors.NotKeeper.selector);
        creditLine.freeze(agentId);

        vm.prank(keeper);
        creditLine.freeze(agentId);
        assertFalse(registry.isActive(agentId));
    }

    function test_liquidate_onlyKeeper() public {
        seedScore(agentId, 700, 1_000e6, 3);
        vm.prank(agentWallet);
        creditLine.draw(agentId, 400e6);

        vm.prank(agentWallet);
        vm.expectRevert(Errors.NotKeeper.selector);
        creditLine.liquidate(agentId);
    }

    function test_liquidate_realizesLossAndFlagsDelinquent() public {
        seedScore(agentId, 700, 1_000e6, 3);
        vm.prank(agentWallet);
        creditLine.draw(agentId, 400e6);

        vm.prank(keeper);
        creditLine.liquidate(agentId);

        (,,,,, bool delinquent) = registry.agents(agentId);
        assertTrue(delinquent);

        ICreditLine.Position memory pos = creditLine.getPosition(agentId);
        assertFalse(pos.active);
        assertEq(pos.principal, 0);
        assertEq(pool.totalBorrowed(), 0);
    }

    function test_setSkim_onlyKeeper() public {
        seedScore(agentId, 700, 1_000e6, 3);
        vm.prank(agentWallet);
        creditLine.draw(agentId, 400e6);

        vm.prank(keeper);
        creditLine.setSkim(agentId, 7500);

        ICreditLine.Position memory pos = creditLine.getPosition(agentId);
        assertEq(pos.skimBps, 7500);
    }

    function test_health_reflectsUtilization() public {
        seedScore(agentId, 700, 1_000e6, 3);
        vm.prank(agentWallet);
        creditLine.draw(agentId, 500e6);
        assertEq(creditLine.health(agentId), 5000); // 50%
    }

    function test_health_zeroWhenNoLimit() public view {
        assertEq(creditLine.health(agentId), 0);
    }
}
