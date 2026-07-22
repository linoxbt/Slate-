// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Fixtures} from "./helpers/Fixtures.sol";
import {Errors} from "../src/libraries/Errors.sol";

contract LiquidityPoolTest is Fixtures {
    address lp1 = makeAddr("lp1");
    address borrowerWallet = makeAddr("borrowerWallet");

    function setUp() public {
        setUpFixtures();
    }

    function test_deposit_mintsSharesAndUpdatesTotalAssets() public {
        fundLP(lp1, 1_000e6);
        assertEq(pool.balanceOf(lp1), 1_000e6);
        assertEq(pool.totalAssets(), 1_000e6);
    }

    function test_withdraw_returnsAssets() public {
        fundLP(lp1, 1_000e6);

        vm.prank(lp1);
        pool.withdraw(400e6, lp1, lp1);

        assertEq(usdc.balanceOf(lp1), 400e6);
        assertEq(pool.totalAssets(), 600e6);
    }

    function test_borrow_onlyCreditLine() public {
        fundLP(lp1, 1_000e6);

        vm.prank(lp1);
        vm.expectRevert(Errors.NotRouter.selector);
        pool.borrow(100e6, lp1);
    }

    function test_borrow_transfersFundsAndUpdatesTotalBorrowed() public {
        fundLP(lp1, 1_000e6);

        vm.prank(address(creditLine));
        pool.borrow(300e6, borrowerWallet);

        assertEq(usdc.balanceOf(borrowerWallet), 300e6);
        assertEq(pool.totalBorrowed(), 300e6);
    }

    function test_borrow_revertsWhenExceedsIdleLiquidity() public {
        fundLP(lp1, 100e6);

        vm.prank(address(creditLine));
        vm.expectRevert(Errors.OverLimit.selector);
        pool.borrow(200e6, borrowerWallet);
    }

    function test_borrow_revertsOnZeroAmount() public {
        vm.prank(address(creditLine));
        vm.expectRevert(Errors.ZeroAmount.selector);
        pool.borrow(0, borrowerWallet);
    }

    function test_accrual_growsTotalAssetsOverTime() public {
        fundLP(lp1, 1_000e6);

        vm.prank(address(creditLine));
        pool.borrow(800e6, borrowerWallet); // 80% utilization = at optimal

        uint256 assetsBefore = pool.totalAssets();

        vm.warp(block.timestamp + 365 days);
        fundLP(lp1, 1); // any deposit triggers _accrue() via _deposit override

        assertGt(pool.totalAssets(), assetsBefore);
    }

    function test_realizeLoss_reducesReserveThenTotalBorrowed() public {
        fundLP(lp1, 1_000e6);

        vm.prank(address(creditLine));
        pool.borrow(500e6, borrowerWallet);

        vm.prank(address(creditLine));
        pool.realizeLoss(500e6);

        assertEq(pool.totalBorrowed(), 0);
    }

    function test_realizeLoss_onlyCreditLine() public {
        vm.prank(lp1);
        vm.expectRevert(Errors.NotRouter.selector);
        pool.realizeLoss(1);
    }

    function test_setCreditLine_onlyAdmin() public {
        vm.prank(lp1);
        vm.expectRevert(Errors.NotKeeper.selector);
        pool.setCreditLine(lp1);
    }

    function test_supplyRateAndBorrowRate_zeroUtilization() public view {
        assertEq(pool.borrowRate(), 0.04e27); // base rate at 0 utilization
        assertEq(pool.supplyRate(), 0);
    }
}
