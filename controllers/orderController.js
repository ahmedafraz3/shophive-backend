import Order from "../models/Order.js";
import Product from "../models/Product.js";

// ✅ @route  POST /api/orders
// ✅ @access Private (buyer only)
export const createOrder = async (req, res) => {
  const { items, shippingAddress, paymentMethod } = req.body;

  if (!items || items.length === 0) {
    res.status(400);
    throw new Error("No items in order");
  }

  // Fetch all products from DB to verify price + stock
  const productIds = items.map((item) => item.product);
  const dbProducts = await Product.find({ _id: { $in: productIds } });

  // Build verified order items
  const orderItems = [];
  for (const item of items) {
    const dbProduct = dbProducts.find(
      (p) => p._id.toString() === item.product
    );

    if (!dbProduct) {
      res.status(404);
      throw new Error(`Product not found: ${item.product}`);
    }

    if (!dbProduct.isActive) {
      res.status(400);
      throw new Error(`Product is no longer available: ${dbProduct.name}`);
    }

    if (dbProduct.stock < item.quantity) {
      res.status(400);
      throw new Error(`Insufficient stock for: ${dbProduct.name}`);
    }
    orderItems.push({
      product: dbProduct._id,
      seller: dbProduct.seller,
      name: dbProduct.name,
      image: dbProduct.images[0].url,
      price: dbProduct.price,       // always use DB price, never trust client
      quantity: item.quantity,
    });
  }
    // Calculate prices
  const itemsPrice = orderItems.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0
  );
  const shippingPrice = itemsPrice > 100 ? 0 : 10;   // free shipping over $100
  const totalPrice = itemsPrice + shippingPrice;
  // Create order
  const order = await Order.create({
    buyer: req.user._id,
    items: orderItems,
    shippingAddress,
    paymentMethod: paymentMethod || "COD",
    itemsPrice,
    shippingPrice,
    totalPrice,
  });
   // Reduce stock for each product
  const stockUpdatePromises = orderItems.map((item) =>
    Product.findByIdAndUpdate(item.product, {
      $inc: { stock: -item.quantity },
    })
  );
  await Promise.all(stockUpdatePromises);

  res.status(201).json({ success: true, data: order });
};

// ✅ @route  GET /api/orders/my-orders
// ✅ @access Private (buyer)
export const getMyOrders = async (req, res) => {
  const orders = await Order.find({ buyer: req.user._id })
    .populate("items.product", "name images")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, data: orders });
};

// ✅ @route  GET /api/orders/:id
// ✅ @access Private (buyer who owns it, seller of items, admin)
export const getOrderById = async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate("buyer", "name email")
    .populate("items.product", "name images");

  if (!order) {
    res.status(404);
    throw new Error("Order not found");
  }

  // Check access — buyer, a seller in the order, or admin
  const isBuyer = order.buyer._id.toString() === req.user._id.toString();
  const isSeller = order.items.some(
    (item) => item.seller.toString() === req.user._id.toString()
  );
  const isAdmin = req.user.role === "admin";

  if (!isBuyer && !isSeller && !isAdmin) {
    res.status(403);
    throw new Error("Not authorized to view this order");
  }

  res.status(200).json({ success: true, data: order });
};

// ✅ @route  PUT /api/orders/:id/status
// ✅ @access Private (seller or admin)
export const updateOrderStatus = async (req, res) => {
  const { orderStatus } = req.body;

  const validStatuses = ["processing", "shipped", "delivered", "cancelled"];
  if (!validStatuses.includes(orderStatus)) {
    res.status(400);
    throw new Error("Invalid order status");
  }

  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error("Order not found");
  }

  // Only seller of items or admin can update status
  const isSeller = order.items.some(
    (item) => item.seller.toString() === req.user._id.toString()
  );
  const isAdmin = req.user.role === "admin";

  if (!isSeller && !isAdmin) {
    res.status(403);
    throw new Error("Not authorized to update this order");
  }

  // If cancelled — restore stock
  if (orderStatus === "cancelled" && order.orderStatus !== "cancelled") {
    const stockRestorePromises = order.items.map((item) =>
      Product.findByIdAndUpdate(item.product, {
        $inc: { stock: item.quantity },
      })
    );
    await Promise.all(stockRestorePromises);
  }

  // If delivered — mark as delivered
  if (orderStatus === "delivered") {
    order.isDelivered = true;
    order.deliveredAt = Date.now();
  }

  order.orderStatus = orderStatus;
  const updated = await order.save();

  res.status(200).json({ success: true, data: updated });
};

// ✅ @route  PUT /api/orders/:id/pay
// ✅ @access Private (buyer)
export const markOrderAsPaid = async (req, res) => {
  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error("Order not found");
  }

  if (order.buyer.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized");
  }

  if (order.isPaid) {
    res.status(400);
    throw new Error("Order is already paid");
  }

  order.isPaid = true;
  order.paidAt = Date.now();
  order.paymentStatus = "paid";

  const updated = await order.save();
  res.status(200).json({ success: true, data: updated });
};

// ✅ @route  GET /api/orders/seller/my-orders
// ✅ @access Private (seller)
export const getSellerOrders = async (req, res) => {
  // Find orders that contain at least one item from this seller
  const orders = await Order.find({
    "items.seller": req.user._id,
  })
    .populate("buyer", "name email")
    .populate("items.product", "name images")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, data: orders });
};

// ✅ @route  GET /api/orders
// ✅ @access Private (admin only)
export const getAllOrders = async (req, res) => {
  const orders = await Order.find()
    .populate("buyer", "name email")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, data: orders });
};
