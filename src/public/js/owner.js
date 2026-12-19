// Require a logged-in OWNER before showing this page at all.
var token = localStorage.getItem("localloop_token");
var user = JSON.parse(localStorage.getItem("localloop_user") || "null");

if (!token || !user || user.role !== "OWNER") {
    window.location.href = "index.html";
}

document.getElementById("navUser").textContent = "Hi, " + (user ? user.name : "");

function authHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
    };
}

function logout() {
    fetch("/api/logout", { method: "POST" }).catch(function () {});
    localStorage.removeItem("localloop_token");
    localStorage.removeItem("localloop_user");
    window.location.href = "index.html";
}

function loadCategories() {
    fetch("/api/categories")
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!json.success) return;
            var list = document.getElementById("categoryList");
            list.innerHTML = "";
            for (var i = 0; i < json.data.length; i++) {
                var opt = document.createElement("option");
                opt.value = json.data[i].name;
                list.appendChild(opt);
            }
        })
        .catch(function () {});
}

function loadProducts() {
    fetch("/api/products")
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!json.success) {
                document.getElementById("productList").textContent = json.error.message;
                return;
            }
            var html = "<table><tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Image</th></tr>";
            for (var i = 0; i < json.data.length; i++) {
                var p = json.data[i];
                html += "<tr>";
                html += "<td>" + p.name + "</td>";
                html += "<td>" + (p.categories ? p.categories.join(", ") : "") + "</td>";
                html += "<td>&#8377;" + p.price + "</td>";
                html += "<td>" + p.stock + "</td>";
                html += "<td>" + p.image + "</td>";
                html += "</tr>";
            }
            html += "</table>";
            document.getElementById("productList").innerHTML = html;
        })
        .catch(function () {
            document.getElementById("productList").textContent = "Could not load products.";
        });
}

document.getElementById("productForm").addEventListener("submit", function (e) {
    e.preventDefault();

    var name = document.getElementById("p-name").value.trim();
    var category = document.getElementById("p-category").value.trim();
    var price = Number(document.getElementById("p-price").value);
    var stock = Number(document.getElementById("p-stock").value);
    var image = document.getElementById("p-image").value.trim();
    var message = document.getElementById("formMessage");

    fetch("/api/products", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ name: name, category: category, price: price, stock: stock, image: image })
    })
        .then(function (res) { return res.json(); })
        .then(function (json) {
            if (!json.success) {
                message.textContent = json.error.message;
                message.style.color = "red";
                return;
            }
            message.textContent = "Product saved.";
            message.style.color = "green";
            document.getElementById("productForm").reset();
            loadCategories();
            loadProducts();
        })
        .catch(function () {
            message.textContent = "Could not connect to server.";
            message.style.color = "red";
        });
});

loadCategories();
loadProducts();
