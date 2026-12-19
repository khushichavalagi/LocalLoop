"use strict";
/* ============================================================
   server.ts  –  LocalLoop (Padmashree Syndicate storefront)
   Express + TypeScript + MySQL — merged backend

   Merges:
     - Auth module (register/login/me/logout) — originally built
       with per-route try/catch, refactored here to use the same
       custom-error-class + centralized-middleware pattern as cart.
     - Cart module (Add to Cart) — now per logged-in user instead
       of a single anonymous cart, per the team's ER schema.
     - Owner module (Add Merchandise) — a shop-owner-only route to
       add new products/categories, originally its own standalone
       app with no auth and its own DB; now gated behind the OWNER
       role and writing into the shared products/categories tables.
     - Order module (Place Order) — originally a no-login, one-
       product-per-order flow with its own DB; the stock-check +
       transaction/row-locking idea was kept, but rebuilt as a real
       checkout: cart_items -> orders/order_items for the logged-in
       user, via POST /api/checkout.

   Schema notes (table names pluralized for MySQL-safety, e.g.
   "orders" not "order" which is a reserved word):
     users, addresses, categories, products, product_categories,
     carts, cart_items, orders, order_items
   `addresses`, `orders`, `order_items` are created per the ER
   diagram so the schema is already in place, but have no routes
   yet — that's a teammate's module still to come.

   Extensions beyond the hand-drawn ER diagram (flagged per our
   discussion): products.image, products.stock.

   Demonstrates (per the assignment):
     1. Exception handling in TypeScript   (custom error classes,
        try/catch/finally, a central error-handling middleware)
     2. Typed Promises and Async/Await     (every DB call and
        route handler is async and returns an explicitly typed
        Promise<T>)
   ============================================================ */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const promise_1 = __importDefault(require("mysql2/promise"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const path_1 = __importDefault(require("path"));
/* ------------------------------------------------------------
   2. CUSTOM ERROR CLASSES  (exception handling)
   ------------------------------------------------------------ */
class AppError extends Error {
    constructor(message, statusCode = 500) {
        super(message);
        this.name = new.target.name;
        this.statusCode = statusCode;
        Object.setPrototypeOf(this, new.target.prototype);
    }
}
class ValidationError extends AppError {
    constructor(message) {
        super(message, 400);
    }
}
class NotFoundError extends AppError {
    constructor(message) {
        super(message, 404);
    }
}
class ConflictError extends AppError {
    constructor(message) {
        super(message, 409);
    }
}
class AuthError extends AppError {
    constructor(message, statusCode = 401) {
        super(message, statusCode);
    }
}
class DatabaseError extends AppError {
    constructor(message = "Database operation failed") {
        super(message, 500);
    }
}
/* ------------------------------------------------------------
   3. DATABASE
   ------------------------------------------------------------ */
const DB_HOST = "127.0.0.1";
const DB_USER = "root";
const DB_PASSWORD = "";
const DB_NAME = "localloop";
const JWT_SECRET = "localloop_demo_secret";
let pool;
async function initDb() {
    const setupConnection = await promise_1.default.createConnection({
        host: DB_HOST,
        user: DB_USER,
        password: DB_PASSWORD,
    });
    await setupConnection.query(`CREATE DATABASE IF NOT EXISTS ${DB_NAME}`);
    await setupConnection.end();
    pool = promise_1.default.createPool({
        host: DB_HOST,
        user: DB_USER,
        password: DB_PASSWORD,
        database: DB_NAME,
    });
    // Tables persist across restarts now that real accounts exist in them.
    await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(50) NOT NULL UNIQUE,
      email VARCHAR(120) NOT NULL UNIQUE,
      phone_idno VARCHAR(15),
      password VARCHAR(255) NOT NULL,
      role ENUM('CUSTOMER','OWNER') NOT NULL DEFAULT 'CUSTOMER',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS addresses (
      address_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      line1 VARCHAR(150) NOT NULL,
      line2 VARCHAR(150),
      pincode VARCHAR(10) NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(user_id)
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      category_id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(50) NOT NULL UNIQUE,
      description VARCHAR(255)
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      product_id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      price DECIMAL(10,2) NOT NULL,
      user_id INT NOT NULL,
      image VARCHAR(100) NOT NULL,
      stock INT NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(user_id)
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS product_categories (
      category_id INT NOT NULL,
      product_id INT NOT NULL,
      PRIMARY KEY (category_id, product_id),
      FOREIGN KEY (category_id) REFERENCES categories(category_id),
      FOREIGN KEY (product_id) REFERENCES products(product_id)
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS carts (
      cart_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      total_amt DECIMAL(10,2) NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(user_id)
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS cart_items (
      cart_item_id INT AUTO_INCREMENT PRIMARY KEY,
      cart_id INT NOT NULL,
      product_id INT NOT NULL,
      quantity DECIMAL(6,2) NOT NULL,
      unit_price DECIMAL(10,2) NOT NULL,
      FOREIGN KEY (cart_id) REFERENCES carts(cart_id),
      FOREIGN KEY (product_id) REFERENCES products(product_id)
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      order_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      address_id INT,
      date DATETIME DEFAULT CURRENT_TIMESTAMP,
      status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
      total_amt DECIMAL(10,2) NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(user_id),
      FOREIGN KEY (address_id) REFERENCES addresses(address_id)
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS order_items (
      order_item_id INT AUTO_INCREMENT PRIMARY KEY,
      order_id INT NOT NULL,
      product_id INT NOT NULL,
      quantity DECIMAL(6,2) NOT NULL,
      price DECIMAL(10,2) NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(order_id),
      FOREIGN KEY (product_id) REFERENCES products(product_id)
    )
  `);
    await seedShopOwnerAndCatalog();
    console.log(`Connected to MySQL database '${DB_NAME}'`);
}
async function seedShopOwnerAndCatalog() {
    // Default shop-owner account (same credentials as the original login module)
    const [ownerRows] = await pool.query("SELECT user_id FROM users WHERE name = ?", ["shopowner"]);
    let ownerId;
    if (ownerRows.length === 0) {
        const hashed = await bcryptjs_1.default.hash("Owner@123", 10);
        const [result] = await pool.query(`INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'OWNER')`, ["shopowner", "owner@localloop.local", hashed]);
        ownerId = result.insertId;
        console.log("Shop Owner account created successfully.");
    }
    else {
        ownerId = ownerRows[0].user_id;
    }
    // Seed categories once
    const [catCount] = await pool.query("SELECT COUNT(*) AS count FROM categories");
    let shirtCatId;
    let pantCatId;
    if (catCount[0].count === 0) {
        const [shirtRes] = await pool.query("INSERT INTO categories (name, description) VALUES ('Shirt', 'Shirting fabrics')");
        const [pantRes] = await pool.query("INSERT INTO categories (name, description) VALUES ('Pant', 'Pant / trouser fabrics')");
        shirtCatId = shirtRes.insertId;
        pantCatId = pantRes.insertId;
    }
    else {
        const [cats] = await pool.query("SELECT category_id, name FROM categories");
        shirtCatId = cats.find((c) => c.name === "Shirt").category_id;
        pantCatId = cats.find((c) => c.name === "Pant").category_id;
    }
    // Seed products once, owned by the shop-owner account
    const [prodCount] = await pool.query("SELECT COUNT(*) AS count FROM products");
    if (prodCount[0].count === 0) {
        const catalog = [
            ["Baby Pink Shirt Fabric", 210.0, "shirt1_210.jpeg", shirtCatId],
            ["Peach Slub Shirt Fabric", 250.0, "shirt2_250.jpeg", shirtCatId],
            ["Grey Melange Pant Fabric", 350.0, "pant1_350.jpeg", pantCatId],
            ["Herringbone Pant Fabric", 525.0, "pant2_525.jpeg", pantCatId],
            ["Taupe Grey Pant Fabric", 595.0, "pant3_595.jpeg", pantCatId],
        ];
        for (const [name, price, image, categoryId] of catalog) {
            const [res] = await pool.query("INSERT INTO products (name, price, user_id, image, stock) VALUES (?, ?, ?, ?, 50)", [name, price, ownerId, image]);
            await pool.query("INSERT INTO product_categories (category_id, product_id) VALUES (?, ?)", [
                categoryId,
                res.insertId,
            ]);
        }
    }
}
/* ------------------------------------------------------------
   4. AUTH HELPERS
   ------------------------------------------------------------ */
function signToken(user) {
    const payload = { userId: user.user_id, name: user.name, role: user.role };
    return jsonwebtoken_1.default.sign(payload, JWT_SECRET, { expiresIn: "1d" });
}
function authenticate(req, _res, next) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : "";
    if (!token) {
        throw new AuthError("Please login first.");
    }
    try {
        req.user = jsonwebtoken_1.default.verify(token, JWT_SECRET);
        next();
    }
    catch {
        throw new AuthError("Invalid or expired token.");
    }
}
// Gate owner-only routes (e.g. adding merchandise) behind the OWNER role.
function requireRole(role) {
    return (req, _res, next) => {
        if (req.user?.role !== role) {
            throw new AuthError("Only a shop owner account can do this.", 403);
        }
        next();
    };
}
/* ------------------------------------------------------------
   5. DATA ACCESS FUNCTIONS  (typed Promises)
   ------------------------------------------------------------ */
async function findUserByIdentifier(identifier) {
    try {
        const [rows] = await pool.query("SELECT user_id, name, email, phone_idno, password, role FROM users WHERE name = ? OR email = ? LIMIT 1", [identifier, identifier.toLowerCase()]);
        return rows.length > 0 ? rows[0] : null;
    }
    catch (err) {
        throw new DatabaseError("Could not look up user");
    }
}
async function createUser(body) {
    const [existing] = await pool.query("SELECT user_id FROM users WHERE name = ? OR email = ?", [body.name, body.email]);
    if (existing.length > 0) {
        throw new ConflictError("Username or email already exists.");
    }
    const hashed = await bcryptjs_1.default.hash(body.password, 10);
    try {
        await pool.query("INSERT INTO users (name, email, phone_idno, password, role) VALUES (?, ?, ?, ?, 'CUSTOMER')", [body.name, body.email, body.phone, hashed]);
    }
    catch (err) {
        throw new DatabaseError("Registration failed.");
    }
}
async function getAllProducts() {
    try {
        const [rows] = await pool.query(`
      SELECT p.product_id, p.name, p.price, p.user_id, p.image, p.stock,
             GROUP_CONCAT(c.name) AS category_names
      FROM products p
      LEFT JOIN product_categories pc ON pc.product_id = p.product_id
      LEFT JOIN categories c ON c.category_id = pc.category_id
      GROUP BY p.product_id
      ORDER BY p.product_id
    `);
        return rows.map((r) => ({
            product_id: r.product_id,
            name: r.name,
            price: r.price,
            user_id: r.user_id,
            image: r.image,
            stock: r.stock,
            categories: r.category_names ? String(r.category_names).split(",") : [],
        }));
    }
    catch (err) {
        throw new DatabaseError("Could not fetch products");
    }
}
async function getProductById(id) {
    let rows;
    try {
        [rows] = await pool.query("SELECT * FROM products WHERE product_id = ?", [id]);
    }
    catch (err) {
        throw new DatabaseError("Could not look up product");
    }
    if (rows.length === 0) {
        throw new NotFoundError(`Product with id ${id} not found`);
    }
    return rows[0];
}
async function getAllCategories() {
    try {
        const [rows] = await pool.query("SELECT category_id, name FROM categories ORDER BY name");
        return rows;
    }
    catch (err) {
        throw new DatabaseError("Could not fetch categories");
    }
}
async function getOrCreateCategoryId(name) {
    const [existing] = await pool.query("SELECT category_id FROM categories WHERE name = ?", [name]);
    if (existing.length > 0)
        return existing[0].category_id;
    const [result] = await pool.query("INSERT INTO categories (name) VALUES (?)", [name]);
    return result.insertId;
}
// MAIN FEATURE (owner module): add a new product, owned by the calling
// shop-owner account, linked to one category (created if it doesn't exist).
async function createProduct(ownerId, body) {
    const categoryId = await getOrCreateCategoryId(body.category);
    try {
        const [result] = await pool.query("INSERT INTO products (name, price, user_id, image, stock) VALUES (?, ?, ?, ?, ?)", [body.name, body.price, ownerId, body.image, body.stock]);
        await pool.query("INSERT INTO product_categories (category_id, product_id) VALUES (?, ?)", [
            categoryId,
            result.insertId,
        ]);
        return await getProductById(result.insertId);
    }
    catch (err) {
        if (err instanceof AppError)
            throw err;
        throw new DatabaseError("Could not save product");
    }
}
async function getOrCreateCart(userId) {
    try {
        const [rows] = await pool.query("SELECT cart_id FROM carts WHERE user_id = ?", [userId]);
        if (rows.length > 0)
            return rows[0].cart_id;
        const [result] = await pool.query("INSERT INTO carts (user_id) VALUES (?)", [userId]);
        return result.insertId;
    }
    catch (err) {
        throw new DatabaseError("Could not access cart");
    }
}
async function recalculateCartTotal(cartId) {
    await pool.query(`UPDATE carts SET total_amt = (
       SELECT COALESCE(SUM(quantity * unit_price), 0) FROM cart_items WHERE cart_id = ?
     ) WHERE cart_id = ?`, [cartId, cartId]);
}
// MAIN FEATURE: add one row to cart_items for the logged-in user's cart
async function addToCart(userId, body) {
    const product = await getProductById(body.productId); // throws NotFoundError if missing
    const cartId = await getOrCreateCart(userId);
    try {
        const [result] = await pool.query("INSERT INTO cart_items (cart_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)", [cartId, product.product_id, body.quantity, product.price]);
        await recalculateCartTotal(cartId);
        const [rows] = await pool.query(`SELECT ci.cart_item_id, ci.cart_id, ci.product_id, ci.quantity, ci.unit_price, p.name AS product_name
       FROM cart_items ci JOIN products p ON p.product_id = ci.product_id
       WHERE ci.cart_item_id = ?`, [result.insertId]);
        return rows[0];
    }
    catch (err) {
        console.error("[addToCart] insert failed:", err);
        throw new DatabaseError("Could not add item to cart");
    }
}
async function getCart(userId) {
    try {
        const cartId = await getOrCreateCart(userId);
        const [cartRows] = await pool.query("SELECT total_amt FROM carts WHERE cart_id = ?", [cartId]);
        const [items] = await pool.query(`SELECT ci.cart_item_id, ci.cart_id, ci.product_id, ci.quantity, ci.unit_price, p.name AS product_name
       FROM cart_items ci JOIN products p ON p.product_id = ci.product_id
       WHERE ci.cart_id = ?
       ORDER BY ci.cart_item_id DESC`, [cartId]);
        return { cart_id: cartId, total_amt: cartRows[0].total_amt, items: items };
    }
    catch (err) {
        if (err instanceof AppError)
            throw err;
        throw new DatabaseError("Could not fetch cart");
    }
}
async function removeCartItem(userId, cartItemId) {
    const cartId = await getOrCreateCart(userId);
    let affectedRows;
    try {
        const [result] = await pool.query("DELETE FROM cart_items WHERE cart_item_id = ? AND cart_id = ?", [cartItemId, cartId]);
        affectedRows = result.affectedRows;
    }
    catch (err) {
        throw new DatabaseError("Could not remove cart item");
    }
    if (affectedRows === 0) {
        throw new NotFoundError(`Cart item with id ${cartItemId} not found in your cart`);
    }
    await recalculateCartTotal(cartId);
}
// MAIN FEATURE (checkout): turn the logged-in user's cart into a real order.
// Uses a transaction with row-locking (FOR UPDATE), the same safety pattern
// the order-placement module used, but against the real per-user cart.
async function placeOrder(userId) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const cartId = await getOrCreateCart(userId);
        const [cartItems] = await connection.query(`SELECT ci.cart_item_id, ci.product_id, ci.quantity, ci.unit_price, p.name AS product_name, p.stock
       FROM cart_items ci
       JOIN products p ON p.product_id = ci.product_id
       WHERE ci.cart_id = ?
       FOR UPDATE`, [cartId]);
        if (cartItems.length === 0) {
            throw new ValidationError("Your cart is empty.");
        }
        // Check stock for every item before changing anything.
        for (const item of cartItems) {
            if (Number(item.quantity) > Number(item.stock)) {
                throw new ValidationError(`Not enough stock for "${item.product_name}". Available: ${item.stock}, requested: ${item.quantity}.`);
            }
        }
        const totalAmt = cartItems.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unit_price), 0);
        const [orderResult] = await connection.query("INSERT INTO orders (user_id, address_id, status, total_amt) VALUES (?, NULL, 'PLACED', ?)", [userId, totalAmt]);
        const orderId = orderResult.insertId;
        const items = [];
        for (const item of cartItems) {
            await connection.query("INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)", [orderId, item.product_id, item.quantity, item.unit_price]);
            await connection.query("UPDATE products SET stock = stock - ? WHERE product_id = ?", [
                item.quantity,
                item.product_id,
            ]);
            items.push({
                product_id: item.product_id,
                product_name: item.product_name,
                quantity: Number(item.quantity),
                price: Number(item.unit_price),
            });
        }
        // Empty the cart now that it has become an order.
        await connection.query("DELETE FROM cart_items WHERE cart_id = ?", [cartId]);
        await connection.query("UPDATE carts SET total_amt = 0 WHERE cart_id = ?", [cartId]);
        await connection.commit();
        return { order_id: orderId, total_amt: totalAmt, status: "PLACED", items };
    }
    catch (err) {
        await connection.rollback();
        if (err instanceof AppError)
            throw err;
        throw new DatabaseError("Could not place order");
    }
    finally {
        connection.release();
    }
}
async function getOrderHistory(userId) {
    try {
        const [orders] = await pool.query("SELECT order_id, status, total_amt FROM orders WHERE user_id = ? ORDER BY order_id DESC", [userId]);
        const results = [];
        for (const order of orders) {
            const [items] = await pool.query(`SELECT oi.product_id, p.name AS product_name, oi.quantity, oi.price
         FROM order_items oi
         JOIN products p ON p.product_id = oi.product_id
         WHERE oi.order_id = ?`, [order.order_id]);
            results.push({
                order_id: order.order_id,
                total_amt: Number(order.total_amt),
                status: order.status,
                items: items.map((i) => ({
                    product_id: i.product_id,
                    product_name: i.product_name,
                    quantity: Number(i.quantity),
                    price: Number(i.price),
                })),
            });
        }
        return results;
    }
    catch (err) {
        throw new DatabaseError("Could not fetch order history");
    }
}
/* ------------------------------------------------------------
   6. VALIDATION  (throws ValidationError on bad input)
   ------------------------------------------------------------ */
function parseRegisterBody(body) {
    if (typeof body !== "object" || body === null) {
        throw new ValidationError("Request body must be a JSON object");
    }
    const { name, email, phone, password } = body;
    if (typeof name !== "string" || name.trim().length < 3) {
        throw new ValidationError("Enter a valid username (at least 3 characters).");
    }
    if (typeof email !== "string" || !email.includes("@")) {
        throw new ValidationError("Enter a valid email address.");
    }
    if (typeof phone !== "string" || !/^[0-9]{10}$/.test(phone)) {
        throw new ValidationError("Enter a valid 10-digit phone number.");
    }
    if (typeof password !== "string" || password.length < 8) {
        throw new ValidationError("Password must be at least 8 characters.");
    }
    return { name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim(), password };
}
function parseLoginBody(body) {
    if (typeof body !== "object" || body === null) {
        throw new ValidationError("Request body must be a JSON object");
    }
    const { identifier, username, password, role } = body;
    const loginId = identifier ?? username;
    if (typeof loginId !== "string" || loginId.trim() === "") {
        throw new ValidationError("Please enter your username or email.");
    }
    if (typeof password !== "string" || password === "") {
        throw new ValidationError("Please enter your password.");
    }
    if (role !== "CUSTOMER" && role !== "OWNER") {
        throw new ValidationError("Please select an account type.");
    }
    return { identifier: loginId.trim(), password, role };
}
function parseAddToCartBody(body) {
    if (typeof body !== "object" || body === null) {
        throw new ValidationError("Request body must be a JSON object");
    }
    const { productId, quantity } = body;
    if (typeof productId !== "number") {
        throw new ValidationError("'productId' is required and must be a number");
    }
    if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0) {
        throw new ValidationError("'quantity' is required and must be a positive number");
    }
    return { productId, quantity };
}
function parseAddProductBody(body) {
    if (typeof body !== "object" || body === null) {
        throw new ValidationError("Request body must be a JSON object");
    }
    const { name, price, stock, image, category } = body;
    if (typeof name !== "string" || name.trim().length === 0) {
        throw new ValidationError("Enter a product name.");
    }
    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        throw new ValidationError("Enter a valid price.");
    }
    const parsedStock = Number(stock);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
        throw new ValidationError("Stock must be a whole number, 0 or more.");
    }
    if (typeof category !== "string" || category.trim().length === 0) {
        throw new ValidationError("Choose or enter a category.");
    }
    const imageName = typeof image === "string" ? image.trim() : "";
    return {
        name: name.trim(),
        price: parsedPrice,
        stock: parsedStock,
        image: imageName,
        category: category.trim(),
    };
}
/* ------------------------------------------------------------
   7. EXPRESS APP
   ------------------------------------------------------------ */
const app = (0, express_1.default)();
const PORT = 3000;
app.use(express_1.default.json());
// server.ts compiles to dist/server.js, but the static assets live in
// src/public (tsc only compiles .ts files, it doesn't copy them), so we
// reach up one level from dist/ back into src/public.
app.use(express_1.default.static(path_1.default.join(__dirname, "..", "src", "public")));
// asyncHandler kept explicit (even though Express 5 auto-forwards async
// errors) so the exception-handling flow stays visible for the assignment.
const asyncHandler = (fn) => (req, res, next) => {
    fn(req, res, next).catch(next);
};
// ---- AUTH ROUTES ----
app.post("/api/register", asyncHandler(async (req, res) => {
    const parsed = parseRegisterBody(req.body); // throws ValidationError
    await createUser(parsed); // throws ConflictError / DatabaseError
    const body = { success: true, message: "Registration successful. You can now login.", data: null };
    res.status(201).json(body);
}));
app.post("/api/login", asyncHandler(async (req, res) => {
    const parsed = parseLoginBody(req.body);
    const user = await findUserByIdentifier(parsed.identifier);
    if (!user) {
        throw new AuthError("Invalid username or password.");
    }
    if (user.role !== parsed.role) {
        throw new AuthError("Incorrect account type selected.", 403);
    }
    const matches = await bcryptjs_1.default.compare(parsed.password, user.password);
    if (!matches) {
        throw new AuthError("Invalid username or password.");
    }
    const token = signToken(user);
    const body = {
        success: true,
        message: "Login successful!",
        data: {
            token,
            user: { name: user.name, email: user.email, phone_idno: user.phone_idno, role: user.role },
        },
    };
    res.status(200).json(body);
}));
app.get("/api/me", authenticate, asyncHandler(async (req, res) => {
    const body = { success: true, data: req.user };
    res.json(body);
}));
app.post("/api/logout", (_req, res) => {
    const body = { success: true, message: "Logout successful.", data: null };
    res.json(body);
});
// ---- PRODUCT ROUTES (public) ----
app.get("/api/products", asyncHandler(async (_req, res) => {
    const products = await getAllProducts();
    const body = { success: true, data: products };
    res.json(body);
}));
app.get("/api/categories", asyncHandler(async (_req, res) => {
    const categories = await getAllCategories();
    const body = { success: true, data: categories };
    res.json(body);
}));
// ---- OWNER ROUTES (require login + OWNER role) ----
app.post("/api/products", authenticate, requireRole("OWNER"), asyncHandler(async (req, res) => {
    const parsed = parseAddProductBody(req.body);
    const product = await createProduct(req.user.userId, parsed);
    const body = { success: true, message: "Product saved.", data: product };
    res.status(201).json(body);
}));
// ---- CART ROUTES (require login) ----
app.get("/api/cart", authenticate, asyncHandler(async (req, res) => {
    const cart = await getCart(req.user.userId);
    const body = { success: true, data: cart };
    res.json(body);
}));
app.post("/api/cart", authenticate, asyncHandler(async (req, res) => {
    const parsed = parseAddToCartBody(req.body);
    const item = await addToCart(req.user.userId, parsed);
    const body = { success: true, message: "Added to cart", data: item };
    res.status(201).json(body);
}));
app.delete("/api/cart/:id", authenticate, asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
        throw new ValidationError("Cart item id must be a whole number");
    }
    await removeCartItem(req.user.userId, id);
    const body = { success: true, message: "Item removed", data: null };
    res.json(body);
}));
// ---- CHECKOUT / ORDER ROUTES (require login) ----
app.post("/api/checkout", authenticate, asyncHandler(async (req, res) => {
    const order = await placeOrder(req.user.userId);
    const body = { success: true, message: "Order placed!", data: order };
    res.status(201).json(body);
}));
app.get("/api/orders", authenticate, asyncHandler(async (req, res) => {
    const orders = await getOrderHistory(req.user.userId);
    const body = { success: true, data: orders };
    res.json(body);
}));
// Central error-handling middleware. MUST be registered after all routes.
app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
        const body = { success: false, error: { message: err.message } };
        res.status(err.statusCode).json(body);
        return;
    }
    if (err instanceof SyntaxError && "body" in err) {
        const body = { success: false, error: { message: "Request body is not valid JSON" } };
        res.status(400).json(body);
        return;
    }
    console.error("[UNEXPECTED ERROR]", err);
    const body = { success: false, error: { message: "Something went wrong" } };
    res.status(500).json(body);
});
/* ------------------------------------------------------------
   8. START
   ------------------------------------------------------------ */
async function start() {
    try {
        await initDb();
        app.listen(PORT, () => {
            console.log(`LocalLoop server running at http://localhost:${PORT}`);
        });
    }
    catch (err) {
        console.error("Failed to start server – is MySQL running?", err);
        process.exit(1);
    }
}
start();
