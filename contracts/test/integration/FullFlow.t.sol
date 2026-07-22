// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Fixtures} from "../helpers/Fixtures.sol";
import {ICreditLine} from "../../src/interfaces/ICreditLine.sol";

contract FullFlowTest is Fixtures {
    address lp1 = makeAddr("lp1");
    address agentWallet = makeAddr("agentWallet");
    address payer = makeAddr("payer");

    function setUp() public {
        setUpFixtures();
    }

    function test_happyPath_depositRegisterDrawAccrueRepayWithdrawWithYield() public {
        // 1. LP funds the pool.
        fundLP(lp1, 100_000e6);

        // 2. Agent registers and gets scored.
        uint256 agentId = registerAgent(agentWallet);
        seedScore(agentId, 720, 5_000e6, 2);

        // 3. Agent draws.
        vm.prank(agentWallet);
        creditLine.draw(agentId, 4_000e6); // 80% utilization = at optimal
        assertEq(usdc.balanceOf(agentWallet), 4_000e6);
        assertEq(creditLine.currentDebt(agentId), 4_000e6);

        // 4. Time passes; interest accrues (live-projected, no intervening tx needed).
        vm.warp(block.timestamp + 180 days);
        uint256 debtAfterAccrual = creditLine.currentDebt(agentId);
        assertGt(debtAfterAccrual, 4_000e6);

        // 5. The agent's earnings are routed through RepaymentRouter, skimming
        // toward the debt. Set skim to 100% so this single payment fully clears it.
        vm.prank(keeper);
        creditLine.setSkim(agentId, 10_000);

        uint256 payment = debtAfterAccrual + 1_000e6;
        usdc.mint(payer, payment);
        vm.startPrank(payer);
        usdc.approve(address(router), payment);
        router.receiveAndSplit(agentId, payment);
        vm.stopPrank();

        // 6. Debt clears; position closes.
        assertEq(creditLine.currentDebt(agentId), 0);
        ICreditLine.Position memory pos = creditLine.getPosition(agentId);
        assertFalse(pos.active);

        // 7. LP withdraws and realizes yield above their original principal.
        uint256 lpShares = pool.balanceOf(lp1);
        vm.prank(lp1);
        uint256 assetsOut = pool.redeem(lpShares, lp1, lp1);
        assertGt(assetsOut, 100_000e6);
    }

    function test_delinquencyPath_drawNoRepayFreezeLiquidateSocializesLoss() public {
        fundLP(lp1, 100_000e6);
        uint256 agentId = registerAgent(agentWallet);
        seedScore(agentId, 560, 5_000e6, 5);

        vm.prank(agentWallet);
        creditLine.draw(agentId, 4_000e6);

        // Agent never repays; time passes well past the delinquency grace period.
        vm.warp(block.timestamp + 400 days);

        vm.prank(keeper);
        creditLine.freeze(agentId);
        assertFalse(registry.isActive(agentId));

        uint256 debtAtLiquidation = creditLine.currentDebt(agentId);
        assertGt(debtAtLiquidation, 4_000e6); // interest accrued while delinquent

        uint256 lpSharesValueBefore = pool.convertToAssets(pool.balanceOf(lp1));

        vm.prank(keeper);
        creditLine.liquidate(agentId);

        // The position's debt claim is fully retired from the pool's books.
        ICreditLine.Position memory pos = creditLine.getPosition(agentId);
        assertFalse(pos.active);
        assertEq(pos.principal, 0);
        assertLt(pool.totalBorrowed(), debtAtLiquidation);

        // Whatever the reserve didn't absorb is socialized onto LPs: their
        // redeemable value drops relative to what it was right before liquidation.
        uint256 lpSharesValueAfter = pool.convertToAssets(pool.balanceOf(lp1));
        assertLt(lpSharesValueAfter, lpSharesValueBefore);

        (,,,,, bool delinquent) = registry.agents(agentId);
        assertTrue(delinquent);
    }
}
