# LocalLoop – Digital Marketplace and Business Management Platform

## Project Overview

LocalLoop is a digital marketplace and business management platform developed to help local businesses establish an online presence and manage their products more efficiently.

The project is developed for **Padmashree Syndicate – Suiting and Shirting Fabrics**. It provides a platform where the shop owner can register and display products, while customers can explore available products, add items to their cart, and place orders.

The main aim of LocalLoop is to make local businesses more accessible to customers through a simple and user-friendly digital platform.

## Objectives

- Provide local businesses with an online platform to showcase their products.
- Allow shop owners to add and manage product information.
- Enable customers to browse products and view their prices and availability.
- Provide basic shopping cart and checkout functionality.
- Store product, customer, and order information in a database.
- Improve the online visibility of local businesses.

## Features

### 1. User Authentication
- Separate login options for customers and shop owners.
- Customer registration with personal login credentials.
- Role-based access to different sections of the application.
- Secure password hashing using bcrypt.

### 2. Shop Owner Module
- Dedicated dashboard for the shop owner.
- Add new products by entering product name, category, price, stock, and image filename.
- View the list of available products.
- Product information is stored in the database.

### 3. Customer Module
- Explore the products available in the store.
- View product names, categories, prices, and stock availability.
- Add products to the shopping cart.
- Proceed with the checkout process.
- View order-related information.

### 4. Dynamic Product Display
- Products added by the shop owner are stored in the database.
- The customer Explore page fetches product information from the backend.
- Newly registered products appear on the Explore page when it fetches the updated product list.

### 5. Database Management
- MySQL database used to store application data.
- Tables for users, products, categories, carts, and orders.
- Backend handles database operations and API requests.

## Technologies Used

| Technology | Purpose |
|---|---|
| HTML | Structure of web pages |
| CSS | Styling and layout |
| JavaScript | Frontend functionality |
| TypeScript | Backend development |
| Node.js | Server-side runtime environment |
| Express.js | Backend framework and API development |
| MySQL | Database management |
| bcryptjs | Password hashing |
| JSON Web Token (JWT) | User authentication |
| npm | Package and dependency management |

## Project Structure

```text
localloop/
│
├── src/
│   ├── public/
│   │   ├── images/
│   │   │   ├── shirt1_210.jpeg
│   │   │   ├── shirt2_250.jpeg
│   │   │   ├── pant1_350.jpeg
│   │   │   ├── pant2_525.jpeg
│   │   │   └── pant3_595.jpeg
│   │   │
│   │   ├── css/
│   │   │   └── style.css
│   │   │
│   │   ├── js/
│   │   │   ├── explore.js
│   │   │   ├── owner.js
│   │   │   └── login.js
│   │   │
│   │   ├── index.html
│   │   ├── explore.html
│   │   └── owner.html
│   │
│   └── server.ts
│
├── package.json
├── package-lock.json
├── tsconfig.json
├── .gitignore
└── README.md
```

## Installation and Setup

Follow these steps to run the project on your local system.

### Prerequisites

Make sure the following software is installed:

- Node.js
- npm (comes with Node.js)
- MySQL Server
- A code editor such as Visual Studio Code

### Step 1: Clone the Repository

Open the terminal and execute:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

Navigate to the project directory:

```bash
cd localloop
```

### Step 2: Install Dependencies

Run the following command to install all the required packages:

```bash
npm install
```

The main dependencies used in this project include:

```bash
npm install express bcryptjs jsonwebtoken mysql2
```

The development dependencies include:

```bash
npm install -D typescript @types/node @types/express @types/jsonwebtoken @types/bcryptjs
```

### Step 3: Configure MySQL

1. Make sure the MySQL server is running.
2. Open `src/server.ts`.
3. Locate the database configuration section.
4. Update the database credentials according to your local MySQL setup.

The current development configuration is:

```typescript
const DB_HOST = "127.0.0.1";
const DB_USER = "root";
const DB_PASSWORD = "1234";
const DB_NAME = "localloop";
```

The application initializes the database and required tables when the server starts.

**Note:** The above credentials are for the development setup. Change the database password and JWT secret before deploying the application publicly. Do not upload real passwords or secrets to GitHub.

### Step 4: Build the Project

Compile the TypeScript backend using:

```bash
npm run build
```

### Step 5: Start the Application

Run the following command:

```bash
npm start
```

Alternatively, use:

```bash
npm run dev
```

### Step 6: Open the Application

Once the server starts successfully, open the following URL in your browser:

```text
http://localhost:3000
```

The application should now be accessible.

## Login Credentials

### Shop Owner Login

A default shop owner account is created automatically during database initialization.

| Field | Credentials |
|---|---|
| Username | `shopowner` |
| Password | `Owner@123` |
| Role | OWNER |

Use these credentials to access the shop owner dashboard.

### Customer Login

New customers can register through the customer registration option and log in using their registered credentials.

**Note:** The default owner credentials are intended for demonstration and local testing. Change them before any public deployment.

## Working of the Application

### Shop Owner Workflow

1. The shop owner opens the application and selects the owner login option.
2. After successful authentication, the owner dashboard is displayed.
3. The owner enters the product name, category, price, stock quantity, and image filename.
4. On clicking the Register Product button, the information is sent to the backend.
5. The backend validates the information and stores the product in the MySQL database.
6. The updated product list is displayed in the owner dashboard.

### Customer Workflow

1. The customer registers or logs in to the application.
2. The customer is redirected to the Explore page.
3. The Explore page fetches the available products from the backend.
4. Products are displayed with their details, including name, category, price, and stock.
5. The customer can add products to the shopping cart.
6. The customer can proceed to checkout.

## Backend API Endpoints

The application uses REST API endpoints to communicate between the frontend and backend.

| HTTP Method | Endpoint | Description |
|---|---|---|
| POST | `/api/register` | Register a new customer |
| POST | `/api/login` | Authenticate a user |
| GET | `/api/me` | Get the current user's information |
| POST | `/api/logout` | Log out the user |
| GET | `/api/products` | Fetch available products |
| GET | `/api/categories` | Fetch product categories |
| POST | `/api/products` | Add a new product (owner only) |
| GET | `/api/cart` | Retrieve cart information |
| POST | `/api/cart` | Add an item to the cart |
| DELETE | `/api/cart/:id` | Remove an item from the cart |
| POST | `/api/checkout` | Proceed with checkout |
| GET | `/api/orders` | Retrieve order information |

## Database Tables

The MySQL database contains the following tables:

| Table | Purpose |
|---|---|
| users | Stores customer and shop owner details |
| addresses | Stores address information |
| categories | Stores product categories |
| products | Stores product details |
| product_categories | Maintains product-category relationships |
| carts | Stores shopping cart information |
| cart_items | Stores individual cart items |
| orders | Stores customer order information |
| order_items | Stores products associated with orders |

## Troubleshooting

**1. MySQL connection error**

- Check whether the MySQL server is running.
- Verify the database username and password in `src/server.ts`.
- Ensure the database configuration is correct.

**2. Module not found error**

Run:

```bash
npm install
```

**3. TypeScript compilation error**

Run:

```bash
npm run build
```

Check the terminal output for errors and verify the TypeScript code.

**4. Application not opening**

- Ensure the backend server is running.
- Check whether port `3000` is available.
- Open `http://localhost:3000` in the browser.

**5. Product image not displaying**

- Check whether the image exists in `src/public/images/`.
- Make sure the filename entered in the product form matches the actual image filename, including its extension.

## Sustainable Development Goals

LocalLoop supports the following United Nations Sustainable Development Goals:

**SDG 8 – Decent Work and Economic Growth**

The platform supports local businesses by improving their digital visibility and helping them reach more customers.

## Conclusion

LocalLoop aims to bridge the gap between local businesses and digital marketplaces. By providing a platform for product registration, product display, customer interaction, and basic order management, it helps businesses take a step towards digitalization.

The project demonstrates how web technologies and database management can be combined to develop a practical solution for local business owners and customers.
