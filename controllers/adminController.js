import User from "../models/User.js";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import Category from "../models/Category.js";
import { deleteFromCloudinary } from "../middleware/uploadMiddleware.js";

// ✅ GET /api/admin/stats
export const getStats = async (req, res) => {
  const [totalUsers, totalProducts, totalOrders, orders] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments(),
    Order.countDocuments(),
    Order.find().select("totalPrice orderStatus createdAt"),
  ]);

  const totalRevenue = orders
    .filter((o) => o.orderStatus !== "cancelled")
    .reduce((acc, o) => acc + o.totalPrice, 0);

  const ordersByStatus = {
    processing: orders.filter((o) => o.orderStatus === "processing").length,
    shipped: orders.filter((o) => o.orderStatus === "shipped").length,
    delivered: orders.filter((o) => o.orderStatus === "delivered").length,
    cancelled: orders.filter((o) => o.orderStatus === "cancelled").length,
  };

  // Last 6 months revenue
  const last6Months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    return {
      month: date.toLocaleString("default", { month: "short" }),
      year: date.getFullYear(),
      monthNum: date.getMonth(),
    };
  }).reverse();

  const monthlyRevenue = last6Months.map(({ month, year, monthNum }) => {
    const revenue = orders
      .filter((o) => {
        const d = new Date(o.createdAt);
        return d.getMonth() === monthNum && d.getFullYear() === year &&
          o.orderStatus !== "cancelled";
      })
      .reduce((acc, o) => acc + o.totalPrice, 0);
    return { month, revenue };
  });

  res.json({
    success: true,
    data: { totalUsers, totalProducts, totalOrders, totalRevenue, ordersByStatus, monthlyRevenue },
  });
};

// ✅ GET /api/admin/users
export const getAllUsers = async (req, res) => {
  const users = await User.find().select("-password").sort({ createdAt: -1 });
  res.json({ success: true, data: users });
};

// ✅ PUT /api/admin/users/:id
export const updateUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) { res.status(404); throw new Error("User not found"); }
  if (user._id.toString() === req.user._id.toString()) {
    res.status(400); throw new Error("Cannot modify your own account");
  }
  user.isActive = req.body.isActive ?? user.isActive;
  user.role = req.body.role || user.role;
  const updated = await user.save();
  res.json({ success: true, data: updated });
};

// ✅ DELETE /api/admin/users/:id
export const deleteUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) { res.status(404); throw new Error("User not found"); }
  if (user._id.toString() === req.user._id.toString()) {
    res.status(400); throw new Error("Cannot delete your own account");
  }
  await user.deleteOne();
  res.json({ success: true, message: "User deleted" });
};

// ✅ GET /api/admin/products
export const getAllProducts = async (req, res) => {
  const products = await Product.find()
    .populate("seller", "name shopName")
    .populate("category", "name")
    .sort({ createdAt: -1 });
  res.json({ success: true, data: products });
};

// ✅ PUT /api/admin/products/:id/toggle
export const toggleProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) { res.status(404); throw new Error("Product not found"); }
  product.isActive = !product.isActive;
  await product.save();
  res.json({ success: true, data: product });
};

// ✅ DELETE /api/admin/products/:id
export const deleteProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) { res.status(404); throw new Error("Product not found"); }
  await Promise.all(product.images.map((img) => deleteFromCloudinary(img.publicId)));
  await product.deleteOne();
  res.json({ success: true, message: "Product deleted" });
};

// ✅ GET /api/admin/orders
export const getAllOrders = async (req, res) => {
  const orders = await Order.find()
    .populate("buyer", "name email")
    .sort({ createdAt: -1 });
  res.json({ success: true, data: orders });
};

// ✅ PUT /api/admin/orders/:id/status
export const updateOrderStatus = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) { res.status(404); throw new Error("Order not found"); }
  if (req.body.orderStatus === "cancelled" && order.orderStatus !== "cancelled") {
    await Promise.all(order.items.map((item) =>
      Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } })
    ));
  }
  if (req.body.orderStatus === "delivered") {
    order.isDelivered = true;
    order.deliveredAt = Date.now();
  }
  order.orderStatus = req.body.orderStatus;
  const updated = await order.save();
  res.json({ success: true, data: updated });
};

// ✅ GET /api/admin/categories
export const getCategories = async (req, res) => {
  const categories = await Category.find().sort({ name: 1 });
  res.json({ success: true, data: categories });
};

// ✅ POST /api/admin/categories
export const createCategory = async (req, res) => {
  const exists = await Category.findOne({ name: req.body.name });
  if (exists) { res.status(400); throw new Error("Category already exists"); }
  const category = await Category.create({ name: req.body.name });
  res.status(201).json({ success: true, data: category });
};

// ✅ PUT /api/admin/categories/:id
export const updateCategory = async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) { res.status(404); throw new Error("Category not found"); }
  category.name = req.body.name || category.name;
  const updated = await category.save();
  res.json({ success: true, data: updated });
};

// ✅ DELETE /api/admin/categories/:id
export const deleteCategory = async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) { res.status(404); throw new Error("Category not found"); }
  await category.deleteOne();
  res.json({ success: true, message: "Category deleted" });
};