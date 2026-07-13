import Product from "../models/Product.js"
import { uploadToCloudinary, deleteFromCloudinary } from "../middleware/uploadMiddleware.js";

// ✅ @route  GET /api/products
// ✅ @access Public
export const getProducts = async (req, res) => {
  const {
    keyword,
    category,
    minPrice,
    maxPrice,
    rating,
    sort,
    page = 1,
    limit = 10,
  } = req.query;

  const query = { isActive: true };

  // Search by keyword
  if (keyword) {
    query.name = { $regex: keyword, $options: "i" };
  }

  // Filter by category
  if (category) {
    query.category = category;
  }

  // Filter by price range
  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = Number(minPrice);
    if (maxPrice) query.price.$lte = Number(maxPrice);
  }

  // Filter by rating
  if (rating) {
    query.rating = { $gte: Number(rating) };
  }

  // Sort options
  const sortOptions = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    top_rated: { rating: -1 },
  };
  const sortBy = sortOptions[sort] || { createdAt: -1 };  // ← was missing

  const skip = (Number(page) - 1) * Number(limit);        // ← was missing

  // Run both DB queries in parallel                       // ← was missing
  const [total, products] = await Promise.all([
    Product.countDocuments(query),
    Product.find(query)
      .populate("seller", "name shopName avatar")
      .populate("category", "name slug")
      .sort(sortBy)
      .skip(skip)
      .limit(Number(limit)),
  ]);

  res.status(200).json({
    success: true,
    total,
    page: Number(page),
    pages: Math.ceil(total / Number(limit)),
    data: products,
  });
};

// ✅ @route  GET /api/products/:id
// ✅ @access Public
export const getProductById = async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate("seller", "name shopName avatar shopDescription")
    .populate("category", "name slug")
    .populate("reviews.user", "name avatar");

  if (!product || !product.isActive) {
    res.status(404);
    throw new Error("Product not found");
  }

  res.status(200).json({ success: true, data: product });
};


// ✅ @route  POST /api/products
// ✅ @access Private (seller only)
export const createProduct = async (req, res) => {
  const { name, description, category } = req.body;
  const price = Number(req.body.price);
  const discountPrice = Number(req.body.discountPrice) || 0;
  const stock = Number(req.body.stock);

  if (!name || !description || !category || isNaN(price) || isNaN(stock)) {
    res.status(400);
    throw new Error("Please provide name, description, category, a valid price, and a valid stock");
  }

  if (!req.files || req.files.length === 0) {
    res.status(400);
    throw new Error("At least one product image is required");
  }

  // Upload all images to Cloudinary
  const imageUploadPromises = req.files.map((file) =>
    uploadToCloudinary(file.buffer, "shophive/products")
  );
  const uploadedImages = await Promise.all(imageUploadPromises);

  const images = uploadedImages.map((img) => ({
    url: img.secure_url,
    publicId: img.public_id,
  }));

  const product = await Product.create({
    seller: req.user._id,
    name,
    description,
    price: Number(price),
    discountPrice: Number(discountPrice) || 0,
    stock: Number(stock),
    category,
    images,
  });

  res.status(201).json({ success: true, data: product });
};

// ✅ @route  PUT /api/products/:id
// ✅ @access Private (seller who owns it, or admin)
export const updateProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error("Product not found");
  }

  // Only the seller who created it or admin can update
  if (
    product.seller.toString() !== req.user._id.toString() &&
    req.user.role !== "admin"
  ) {
    res.status(403);
    throw new Error("Not authorized to update this product");
  }
 const { name, description, category } = req.body;
const price = req.body.price ? Number(req.body.price) : undefined;
const discountPrice = req.body.discountPrice !== undefined ? Number(req.body.discountPrice) : undefined;
const stock = req.body.stock !== undefined ? Number(req.body.stock) : undefined;
const isActive = req.body.isActive !== undefined ? req.body.isActive === "true" : undefined;

  // If new images uploaded, upload them and replace old ones
  if (req.files && req.files.length > 0) {
    // Delete old images from Cloudinary
    const deletePromises = product.images.map((img) =>
      deleteFromCloudinary(img.publicId)
    );
    await Promise.all(deletePromises);
    
  // Upload new images
    const imageUploadPromises = req.files.map((file) =>
      uploadToCloudinary(file.buffer, "shophive/products")
    );
    const uploadedImages = await Promise.all(imageUploadPromises);
    product.images = uploadedImages.map((img) => ({
      url: img.secure_url,
      publicId: img.public_id,
    }));
  }

  // Update other product fields
  product.name = name || product.name;
  product.description = description || product.description;
  product.price = price !== undefined ? price : product.price;
  product.discountPrice = discountPrice !== undefined ? discountPrice : product.discountPrice;
  product.stock = stock !== undefined ? stock : product.stock;
  product.category = category || product.category;
  product.isActive = isActive !== undefined ? isActive : product.isActive;

  const updated=await product.save();
  res.status(200).json({ success: true, data: updated });
};

// ✅ @route  DELETE /api/products/:id
// ✅ @access Private (seller who owns it, or admin)
export const deleteProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    res.status(404);
    throw new Error("Product not found");
  }

  if (
    product.seller.toString() !== req.user._id.toString() &&
    req.user.role !== "admin"
  ) {
    res.status(403);
    throw new Error("Not authorized to delete this product");
  }
const deletePromises = product.images.map((img) => deleteFromCloudinary(img.publicId));
await Promise.all(deletePromises);
await product.deleteOne();
res.status(200).json({ success: true, message: "Product deleted successfully" });
};


// ✅ @route  POST /api/products/:id/reviews
// ✅ @access Private (buyer only)
export const addReview = async (req, res) => {
    const {rating, comment} = req.body;

    const product = await Product.findById(req.params.id);

    if(!product)
    {
        res.status(404);
        throw new Error("Product not found");
    }

    const alreadyReviewed = product.reviews.find(
        (r)=> r.user.toString() === req.user._id.toString());

    if(alreadyReviewed)
    {
        res.status(400);
        throw new Error("You have already reviewed this product");
    }

    const review = {
    user: req.user._id,
    name: req.user.name,
    rating: Number(rating),
    comment,
  };
  product.reviews.push(review);
  product.numReviews = product.reviews.length;
  product.rating =
    product.reviews.reduce((acc, r) => acc + r.rating, 0) /
    product.reviews.length;

 await product.save();
  res.status(201).json({ success: true, message: "Review added" });
};

// ✅ @route  GET /api/products/seller/my-products
// ✅ @access Private (seller only)
export const getMyProducts = async (req, res) => {
  const products = await Product.find({ seller: req.user._id })
    .populate("category", "name")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, data: products });
};