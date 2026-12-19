let selectedRole = "CUSTOMER";

// Get HTML elements
const loginBox = document.getElementById("loginBox");
const registerBox = document.getElementById("registerBox");
const dashboardBox = document.getElementById("dashboardBox");

// CUSTOMER AND SHOP OWNER SELECTION
document.querySelectorAll(".role").forEach(button => {
    button.addEventListener("click", function () {
        selectedRole = this.dataset.role;

        document.querySelectorAll(".role").forEach(btn => {
            btn.classList.remove("active");
        });

        this.classList.add("active");

        // Registration is only for customers
        document.getElementById("registerLink").style.display =
            selectedRole === "CUSTOMER" ? "block" : "none";
    });
});

// OPEN CUSTOMER REGISTRATION
document.getElementById("showRegister").addEventListener("click", function(e) {
    e.preventDefault();

    loginBox.classList.add("hidden");
    registerBox.classList.remove("hidden");
});

// RETURN TO LOGIN
document.getElementById("showLogin").addEventListener("click", function(e) {
    e.preventDefault();

    registerBox.classList.add("hidden");
    loginBox.classList.remove("hidden");
});

// CUSTOMER REGISTRATION
document.getElementById("registerForm").addEventListener("submit", async function(e) {
    e.preventDefault();

    const name = document.getElementById("newUsername").value.trim();
    const email = document.getElementById("newEmail").value.trim();
    const phone = document.getElementById("newPhone").value.trim();
    const password = document.getElementById("newPassword").value;

    const message = document.getElementById("registerMessage");

    try {
        const response = await fetch("/api/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name,
                email,
                phone,
                password
            })
        });

        const json = await response.json();

        message.textContent = json.success ? json.message : json.error.message;
        message.style.color = json.success ? "green" : "red";

        if (json.success) {
            document.getElementById("registerForm").reset();

            setTimeout(() => {
                registerBox.classList.add("hidden");
                loginBox.classList.remove("hidden");
            }, 1200);
        }

    } catch (error) {
        message.textContent = "Unable to connect to server.";
        message.style.color = "red";
    }
});

// CUSTOMER AND SHOP OWNER LOGIN
document.getElementById("loginForm").addEventListener("submit", async function(e) {
    e.preventDefault();

    const identifier = document.getElementById("identifier").value.trim();
    const password = document.getElementById("password").value;
    const message = document.getElementById("loginMessage");

    try {
        const response = await fetch("/api/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                identifier,
                password,
                role: selectedRole
            })
        });

        const json = await response.json();

        if (!json.success) {
            message.textContent = json.error.message;
            message.style.color = "red";
            return;
        }

        const { token, user } = json.data;

        // Store the session so explore.html / the cart can use it
        localStorage.setItem("localloop_token", token);
        localStorage.setItem("localloop_user", JSON.stringify(user));

        if (selectedRole === "CUSTOMER") {
            // Customers go straight into the shop
            window.location.href = "explore.html";
        } else {
            // Shop Owners go to the merchandise-management page
            window.location.href = "owner.html";
        }

    } catch (error) {
        message.textContent = "Unable to connect to server.";
        message.style.color = "red";
    }
});

// SHOW OR HIDE PASSWORD
document.getElementById("showPassword").addEventListener("click", function() {
    const password = document.getElementById("password");

    if (password.type === "password") {
        password.type = "text";
        this.textContent = "Hide";
    } else {
        password.type = "password";
        this.textContent = "Show";
    }
});

// LOGOUT (from the Owner placeholder dashboard)
document.getElementById("logoutButton").addEventListener("click", async function() {
    try {
        await fetch("/api/logout", { method: "POST" });
    } catch (error) {
        console.log("Logout request failed.");
    }

    localStorage.removeItem("localloop_token");
    localStorage.removeItem("localloop_user");

    dashboardBox.classList.add("hidden");
    loginBox.classList.remove("hidden");

    document.getElementById("loginForm").reset();
    document.getElementById("loginMessage").textContent = "";
});

// If a customer is already logged in (token in localStorage), skip straight
// to the shop instead of showing the login form again.
(function redirectIfAlreadyLoggedIn() {
    const token = localStorage.getItem("localloop_token");
    const user = JSON.parse(localStorage.getItem("localloop_user") || "null");
    if (token && user && user.role === "CUSTOMER") {
        window.location.href = "explore.html";
    }
})();
