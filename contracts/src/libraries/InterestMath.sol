// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Ray (1e27) fixed-point math for the reserve-model interest curve and
/// index-based borrow accounting. All "Ray" inputs/outputs (rates, utilization,
/// indices) are expressed in 1e27 fixed point unless noted otherwise.
library InterestMath {
    uint256 internal constant RAY = 1e27;

    function rayMul(uint256 a, uint256 b) internal pure returns (uint256) {
        return (a * b + RAY / 2) / RAY;
    }

    function rayDiv(uint256 a, uint256 b) internal pure returns (uint256) {
        return (a * RAY + b / 2) / b;
    }

    /// @notice Utilization = borrowed / supply, expressed in ray. Returns 0 when
    /// supply is 0 to avoid division by zero on an empty pool.
    function utilization(uint256 borrowed, uint256 supply) internal pure returns (uint256) {
        if (supply == 0) return 0;
        return rayDiv(borrowed, supply);
    }

    /// @notice Two-slope ("kinked") borrow rate curve, all params in ray.
    /// Below `optimal` utilization: base + slope1 * (util / optimal).
    /// At/above `optimal` utilization: base + slope1 + slope2 * (util - optimal) / (1 - optimal).
    function borrowRate(uint256 util, uint256 base, uint256 slope1, uint256 slope2, uint256 optimal)
        internal
        pure
        returns (uint256)
    {
        if (util <= optimal) {
            if (optimal == 0) return base;
            return base + rayMul(slope1, rayDiv(util, optimal));
        }
        uint256 excessUtil = util - optimal;
        uint256 maxExcess = RAY - optimal;
        if (maxExcess == 0) return base + slope1 + slope2;
        return base + slope1 + rayMul(slope2, rayDiv(excessUtil, maxExcess));
    }

    /// @notice Grows a borrow index linearly by `ratePerSec` over `dt` seconds:
    /// index * (1 + ratePerSec * dt). `ratePerSec` is a ray per-second rate.
    function accrue(uint256 index, uint256 ratePerSec, uint256 dt) internal pure returns (uint256) {
        return rayMul(index, RAY + ratePerSec * dt);
    }
}
