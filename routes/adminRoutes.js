import express from "express";
import { protect, restrictTo } from "../middleware/authMiddleware.js";
import {
  getStats, getAllUsers, updateUser, deleteUser,
  getAllProducts, toggleProduct, deleteProduct,
  getAllOrders, updateOrderStatus,
  getCategories, createCategory, updateCategory, deleteCategory,
} from "../controllers/adminController.js";

const router = express.Router();

// All admin routes are protected + admin only
router.use(protect, restrictTo("admin"));

router.get("/stats", getStats);

router.get("/users", getAllUsers);
router.put("/users/:id", updateUser);
router.delete("/users/:id", deleteUser);

router.get("/products", getAllProducts);
router.put("/products/:id/toggle", toggleProduct);
router.delete("/products/:id", deleteProduct);

router.get("/orders", getAllOrders);
router.put("/orders/:id/status", updateOrderStatus);

router.get("/categories", getCategories);
router.post("/categories", createCategory);
router.put("/categories/:id", updateCategory);
router.delete("/categories/:id", deleteCategory);

export default router;