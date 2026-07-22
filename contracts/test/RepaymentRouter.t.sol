// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Fixtures} from "./helpers/Fixtures.sol";
import {Errors} from "../src/libraries/Errors.sol";
import {RepaymentRouter} from "../src/RepaymentRouter.sol";

contract RepaymentRouterTest is Fixtures {
    address lp1 = makeAddr("lp1");
    address agentWallet = makeAddr("agentWallet");
    address payer = makeAddr("payer");
    uint256 agentId;

    function setUp() public {
        setUpFixtures();
        fundLP(lp1, 100_000e6);
        agentId = registerAgent(agentWallet);
        seedScore(agentId, 700, 1_000e6, 3);

        vm.prank(agentWallet);
        creditLine.draw(agentId, 400e6); // agentWallet now holds 400e6, debt = 400e6
    }

    function _pay(uint256 amount) internal {
        usdc.mint(payer, amount);
        vm.startPrank(payer);
        usdc.approve(address(router), amount);
        router.receiveAndSplit(agentId, amount);
        vm.stopPrank();
    }

    function test_receiveAndSplit_skimsConfiguredShareTowardDebt() public {
        // default skim is 50% (CreditLine.DEFAULT_SKIM_BPS)
        _pay(300e6);

        // skim = 300e6 * 50% = 150e6 (< 400e6 debt, so the full skim applies)
        assertEq(creditLine.currentDebt(agentId), 250e6);
        assertEq(usdc.balanceOf(agentWallet), 400e6 + 150e6);
    }

    function test_receiveAndSplit_capsSkimAtOutstandingDebt() public {
        vm.prank(keeper);
        creditLine.setSkim(agentId, 10_000); // 100%

        _pay(1_000e6);

        // skim capped at outstanding debt (400e6); remainder (600e6) forwarded
        assertEq(creditLine.currentDebt(agentId), 0);
        assertEq(usdc.balanceOf(agentWallet), 400e6 + 600e6);
    }

    function test_receiveAndSplit_zeroDebt_allForwarded() public {
        vm.prank(keeper);
        creditLine.setSkim(agentId, 10_000); // 100%
        _pay(1_000e6); // clears the 400e6 debt, forwards 600e6

        assertEq(creditLine.currentDebt(agentId), 0);

        _pay(100e6); // debt is 0 -> skim must be 0 despite 100% skimBps
        assertEq(usdc.balanceOf(agentWallet), 400e6 + 600e6 + 100e6);
    }

    function test_receiveAndSplit_revertsOnZeroAmount() public {
        vm.expectRevert(Errors.ZeroAmount.selector);
        router.receiveAndSplit(agentId, 0);
    }

    function test_receiveAndSplit_emitsEarningsRouted() public {
        usdc.mint(payer, 300e6);
        vm.startPrank(payer);
        usdc.approve(address(router), 300e6);

        vm.expectEmit(true, false, false, true);
        emit RepaymentRouter.EarningsRouted(agentId, 300e6, 150e6, 150e6);
        router.receiveAndSplit(agentId, 300e6);
        vm.stopPrank();
    }
}
