// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {InterestMath} from "../src/libraries/InterestMath.sol";

contract InterestMathTest is Test {
    uint256 constant RAY = InterestMath.RAY;

    function test_rayMul_basic() public pure {
        assertEq(InterestMath.rayMul(2 * RAY, 3 * RAY), 6 * RAY);
    }

    function test_rayDiv_basic() public pure {
        assertEq(InterestMath.rayDiv(6 * RAY, 3 * RAY), 2 * RAY);
    }

    function test_utilization_zeroSupply() public pure {
        assertEq(InterestMath.utilization(100, 0), 0);
    }

    function test_utilization_half() public pure {
        assertEq(InterestMath.utilization(50, 100), RAY / 2);
    }

    function test_borrowRate_belowOptimal() public pure {
        uint256 base = 0.04e27;
        uint256 slope1 = 0.07e27;
        uint256 slope2 = 0.6e27;
        uint256 optimal = 0.8e27;
        uint256 util = 0.4e27; // half of optimal

        uint256 rate = InterestMath.borrowRate(util, base, slope1, slope2, optimal);
        // expected = base + slope1 * (util / optimal) = 0.04 + 0.07 * 0.5 = 0.075
        assertApproxEqAbs(rate, 0.075e27, 1e15);
    }

    function test_borrowRate_atOptimal() public pure {
        uint256 base = 0.04e27;
        uint256 slope1 = 0.07e27;
        uint256 slope2 = 0.6e27;
        uint256 optimal = 0.8e27;

        uint256 rate = InterestMath.borrowRate(optimal, base, slope1, slope2, optimal);
        assertApproxEqAbs(rate, base + slope1, 1e15);
    }

    function test_borrowRate_aboveOptimal() public pure {
        uint256 base = 0.04e27;
        uint256 slope1 = 0.07e27;
        uint256 slope2 = 0.6e27;
        uint256 optimal = 0.8e27;
        uint256 util = 0.9e27; // halfway between optimal and 100%

        uint256 rate = InterestMath.borrowRate(util, base, slope1, slope2, optimal);
        // excessUtil=0.1, maxExcess=0.2 -> fraction=0.5 -> base + slope1 + slope2*0.5
        assertApproxEqAbs(rate, base + slope1 + slope2 / 2, 1e15);
    }

    function test_borrowRate_zeroOptimalAndZeroUtil_returnsBase() public pure {
        // util == optimal == 0 hits the div-by-zero guard in the below-optimal branch.
        uint256 rate = InterestMath.borrowRate(0, 0.04e27, 0.07e27, 0.6e27, 0);
        assertEq(rate, 0.04e27);
    }

    function test_borrowRate_zeroOptimal_allUtilIsAboveOptimal() public pure {
        // optimal == 0 with any positive utilization falls into the above-optimal
        // branch with maxExcess == RAY, i.e. base + slope1 + slope2 * util.
        uint256 rate = InterestMath.borrowRate(0.5e27, 0.04e27, 0.07e27, 0.6e27, 0);
        assertApproxEqAbs(rate, 0.04e27 + 0.07e27 + 0.3e27, 1e15);
    }

    function test_accrue_growsIndexOverTime() public pure {
        uint256 index = RAY;
        uint256 ratePerSec = uint256(0.11e27) / 365 days; // ~11% APR
        uint256 newIndex = InterestMath.accrue(index, ratePerSec, 365 days);
        assertGt(newIndex, index);
        assertApproxEqAbs(newIndex, index + (index * 0.11e27) / RAY, 1e18);
    }

    function test_accrue_zeroDt_noChange() public pure {
        assertEq(InterestMath.accrue(RAY, 123, 0), RAY);
    }
}
