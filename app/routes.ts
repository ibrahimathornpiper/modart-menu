
import { type RouteConfig, index, route, layout } from "@react-router/dev/routes";

export default [
    index("routes/home.tsx"),
    route("login", "routes/login.tsx"),
    route("register", "routes/register.tsx"),
    route("cart", "routes/cart.tsx"),
    route("workshops", "routes/workshops.tsx"),

    // Admin Routes
    route("admin/login", "routes/admin/login.tsx"),
    // Admin Wrapper
    layout("routes/admin/layout.tsx", [
        route("admin/dashboard", "routes/admin/dashboard.tsx"),
        route("admin", "routes/admin/dashboard.tsx", { id: "admin-root" }), // Default redirect
        route("admin/pos", "routes/admin/pos.tsx"),
        route("admin/products", "routes/admin/dashboard.tsx", { id: "admin-products" }),
        route("admin/orders", "routes/admin/dashboard.tsx", { id: "admin-orders" }),
        route("admin/customers", "routes/admin/customers.tsx"),
        route("admin/campaigns", "routes/admin/campaigns.tsx"),
        route("admin/content", "routes/admin/content.tsx"),
        route("admin/inventory", "routes/admin/inventory.tsx"),
        route("admin/analytics", "routes/admin/analytics.tsx"),
        route("admin/settings", "routes/admin/settings.tsx"),
        route("admin/backup", "routes/admin/backup.tsx"),
        route("admin/qr", "routes/admin/qr.tsx"),
        route("admin/workshop-definitions", "routes/admin/workshop-definitions.tsx"),
    ]),
] satisfies RouteConfig;
