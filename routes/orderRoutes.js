import express from "express";
import {
  createOrder,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  markOrderAsPaid,
  getSellerOrders,
  getAllOrders,
} from "../controllers/orderController.js";
import { protect, restrictTo } from "../middleware/authMiddleware.js";

const router = express.Router();

// Admin
router.get("/", protect, restrictTo("admin"), getAllOrders);

// Buyer
router.post("/", protect, restrictTo("buyer"), createOrder);
router.get("/my-orders", protect, restrictTo("buyer"), getMyOrders);

// Seller
router.get("/seller/my-orders", protect, restrictTo("seller"), getSellerOrders);

// Shared (buyer + seller + admin) — keep :id routes LAST
router.get("/:id", protect, getOrderById);
router.put("/:id/status", protect, restrictTo("seller", "admin"), updateOrderStatus);
router.put("/:id/pay", protect, restrictTo("buyer"), markOrderAsPaid);

export default router;