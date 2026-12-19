// Require a logged-in CUSTOMER before showing this page at all.
var token = localStorage.getItem("localloop_token");
var user = JSON.parse(localStorage.getItem("localloop_user") || "null");

if (!token || !user || user.role !== "CUSTOMER") {
    window.location.href = "index.html";
}

document.getElementById("navUser").textContent = "Hi, " + (user ? user.name : "");

function authHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
    };
}

function showPage(page) {
    document.getElementById("explorePage").style.display = (page === "explore") ? "block" : "none";
    document.getElementById("cartPage").style.display = (page === "cart") ? "block" : "none";
    document.getElementById("ordersPage").style.display = (page === "orders") ? "block" : "none";
    if (page === "explore") loadProducts();
    if (page === "cart") loadCart();
    if (page === "orders") loadOrders();
}

function showToast(message, isError) {
    var toast = document.getElementById("toast");
    toast.textContent = message;
    toast.style.backgroundColor = isError ? "#a33" : "black";
    toast.style.display = "block";
    setTimeout(function () {
        toast.style.display = "none";
    }, 2500);
}

function logout() {
    fetch("/api/logout", { method: "POST" }).catch(function () {});
    localStorage.removeItem("localloop_token");
    localStorage.removeItem("localloop_user");
    window.location.href = "index.html";
}

function loadProducts() {
    fetch("/api/products")
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!json.success) {
                showToast(json.error.message, true);
                return;
            }
            var html = "";
            for (var i = 0; i < json.data.length; i++) {
                var p = json.data[i];
                html += "<div class='product'>";
                html += "<img src='images/" + p.image + "' alt='" + p.name + "'>";
                html += "<h3>" + p.name + "</h3>";
                html += "<p>" + (p.categories ? p.categories.join(", ") : "") + "</p>";
                html += "<p>&#8377;" + p.price + " / meter</p>";
                html += "<p>Stock: " + p.stock + "</p>";
                html += "<input type='number' id='qty-" + p.product_id + "' value='1' min='1' step='1'>";
                html += "<br><button onclick=\"addToCart(" + p.product_id + ")\">Add to Cart</button>";
                html += "</div>";
            }
            document.getElementById("productList").innerHTML = html;
        })
        .catch(function (err) {
            showToast("Could not load products", true);
        });
}

function addToCart(productId) {
    var qtyInput = document.getElementById("qty-" + productId);
    var quantity = Number(qtyInput.value);

    fetch("/api/cart", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ productId: productId, quantity: quantity })
    })
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!json.success) {
                showToast(json.error.message, true);
                return;
            }
            showToast(json.data.product_name + " added to cart!", false);
        })
        .catch(function (err) {
            showToast("Could not add item to cart", true);
        });
}

function loadCart() {
    fetch("/api/cart", { headers: authHeaders() })
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!json.success) {
                showToast(json.error.message, true);
                return;
            }
            var items = json.data.items;
            if (items.length === 0) {
                document.getElementById("cartList").innerHTML = "<p>Your cart is empty.</p>";
                return;
            }
            var html = "<table><tr><th>Product</th><th>Price</th><th>Quantity</th><th>Subtotal</th><th></th></tr>";
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                var subtotal = item.unit_price * item.quantity;
                html += "<tr>";
                html += "<td>" + item.product_name + "</td>";
                html += "<td>&#8377;" + item.unit_price + "</td>";
                html += "<td>" + item.quantity + "</td>";
                html += "<td>&#8377;" + subtotal.toFixed(2) + "</td>";
                html += "<td><button class='remove-btn' onclick=\"removeItem(" + item.cart_item_id + ")\">Remove</button></td>";
                html += "</tr>";
            }
            html += "</table>";
            html += "<h3>Total: &#8377;" + Number(json.data.total_amt).toFixed(2) + "</h3>";
            document.getElementById("cartList").innerHTML = html;
        })
        .catch(function (err) {
            showToast("Could not load cart", true);
        });
}

function placeOrder() {
    fetch("/api/checkout", {
        method: "POST",
        headers: authHeaders()
    })
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!json.success) {
                showToast(json.error.message, true);
                return;
            }
            showToast("Order #" + json.data.order_id + " placed! Total: \u20b9" + json.data.total_amt, false);
            loadCart();
        })
        .catch(function (err) {
            showToast("Could not place order", true);
        });
}

function loadOrders() {
    fetch("/api/orders", { headers: authHeaders() })
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!json.success) {
                showToast(json.error.message, true);
                return;
            }
            var orders = json.data;
            if (orders.length === 0) {
                document.getElementById("orderList").innerHTML = "<p>No orders yet.</p>";
                return;
            }
            var html = "";
            for (var i = 0; i < orders.length; i++) {
                var order = orders[i];
                html += "<div class='card'>";
                html += "<h3>Order #" + order.order_id + " \u2014 " + order.status + "</h3>";
                html += "<table><tr><th>Product</th><th>Quantity</th><th>Price</th></tr>";
                for (var j = 0; j < order.items.length; j++) {
                    var item = order.items[j];
                    html += "<tr><td>" + item.product_name + "</td><td>" + item.quantity + "</td><td>&#8377;" + item.price + "</td></tr>";
                }
                html += "</table>";
                html += "<p><b>Total: &#8377;" + order.total_amt.toFixed(2) + "</b></p>";
                html += "</div>";
            }
            document.getElementById("orderList").innerHTML = html;
        })
        .catch(function (err) {
            showToast("Could not load orders", true);
        });
}

function removeItem(id) {
    fetch("/api/cart/" + id, { method: "DELETE", headers: authHeaders() })
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!json.success) {
                showToast(json.error.message, true);
                return;
            }
            showToast("Item removed", false);
            loadCart();
        })
        .catch(function (err) {
            showToast("Could not remove item", true);
        });
}

// start on the Explore page
showPage('explore');
