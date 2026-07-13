import express from "express";
import {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  addReview,
  getMyProducts,
} from "../controllers/productController.js";
import { protect, restrictTo } from "../middleware/authMiddleware.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Public
router.get("/", getProducts);
router.get("/:id", getProductById);

// Seller only
router.get("/seller/my-products", protect, restrictTo("seller"), getMyProducts);
router.post("/", protect, restrictTo("seller"), upload.array("images", 5), createProduct);
router.put("/:id", protect, restrictTo("seller", "admin"), upload.array("images", 5), updateProduct);
router.delete("/:id", protect, restrictTo("seller", "admin"), deleteProduct);

// Buyer only
router.post("/:id/reviews", protect, restrictTo("buyer"), addReview);

export default router;