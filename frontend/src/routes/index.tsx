import { type ReactNode } from "react"
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useLocation,
  useSearchParams,
} from "react-router-dom"
import AdminLayout from "@/components/layout/admin/layout"
import AuthLayout from "@/components/layout/auth/layout"
import CustomerLayout from "@/components/layout/customer/layout"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import DashboardPage from "@/pages/admin/dashboard"
import GroomingBookingsPage from "@/pages/admin/grooming-bookings"
import GroomingBranchesPage from "@/pages/admin/grooming-branches"
import GroomingSchedulePage from "@/pages/admin/grooming-schedule"
import GroomingServicesPage from "@/pages/admin/grooming-services"
import DeliveriesPage from "@/pages/admin/deliveries"
import ShippingCarriersPage from "@/pages/admin/shipping-carriers"
import BoxManagementPage from "@/pages/admin/box-management"
import CategoryManagementPage from "@/pages/admin/category-management"
import InventoryPage from "@/pages/admin/inventory"
import ProductsPage from "@/pages/admin/products"
import AdminSignInPage from "@/pages/admin/login"
import StaffPage from "@/pages/admin/staff"
import TransactionDetailPage from "@/pages/admin/transaction-detail"
import TransactionsPage from "@/pages/admin/transactions"
import OrdersPage from "@/pages/admin/orders"
import AccountAddressesPage from "@/pages/customer/account-addresses"
import AccountPaymentMethodsPage from "@/pages/customer/account-payment-methods"
import AccountOverviewPage from "@/pages/customer/account-overview"
import CartCheckoutPage from "@/pages/customer/cart-checkout"
import CustomerGroomingPage from "@/pages/customer/grooming-booking"
import HomePage from "@/pages/customer/home"
import OrderTrackingPage from "@/pages/customer/order-tracking"
import PublicOrderTrackingPage from "@/pages/customer/public-order-tracking"
import PaymentProcessingPage from "@/pages/customer/payment-processing"
import PetProfilePage from "@/pages/customer/pet-profile"
import PetProfilesPage from "@/pages/customer/pet-profiles"
import ProductDetailPage from "@/pages/customer/product-detail"
import RecommendationResultPage from "@/pages/customer/recommendation-result"
import SearchCategoryListingPage from "@/pages/customer/search-category-listing"
import CustomerRegisterPage from "@/pages/customer/auth/register"
import CustomerLoginPage from "@/pages/customer/auth/login"
import SubscriptionManagementPage from "@/pages/customer/subscription-management"
import SupportPage from "@/pages/customer/support"
import { BlogArticlePage, BlogPage } from "@/pages/customer/blog"
import NotFoundPage from "@/pages/not-found"
import {
  DeliveryPolicyPage,
  PrivacyPage,
  ReturnsPolicyPage,
  TermsPage,
} from "@/pages/legal/policies"

function RequireCustomer({ children }: { children: ReactNode }) {
  const { user, isSessionLoading } = useCustomerAuth()
  const location = useLocation()
  if (isSessionLoading) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground">Loading...</div>
  }
  if (!user) {
    const redirect = `${location.pathname}${location.search}`
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />
  }
  return children
}

function Protected({ children }: { children: ReactNode }) {
  return <RequireCustomer>{children}</RequireCustomer>
}

function PaymentReturnRedirect() {
  const [params] = useSearchParams()
  const paymentId = params.get("paymentId") ?? params.get("orderId")
  return paymentId
    ? <Navigate to={`/payment/${encodeURIComponent(paymentId)}?fromPayOS=1`} replace />
    : <Navigate to="/track-order" replace />
}

function LegacyShopRedirect() {
  const location = useLocation()
  return <Navigate to={`/products${location.search}`} replace />
}

export const router = createBrowserRouter([
  {
    element: (
      <AuthLayout>
        <Outlet />
      </AuthLayout>
    ),
    children: [
      { path: "admin/login", element: <AdminSignInPage /> },
      { path: "login", element: <CustomerLoginPage /> },
      { path: "register", element: <CustomerRegisterPage /> },
    ],
  },
  {
    path: "/admin",
    element: <AdminLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "products", element: <ProductsPage /> },
      { path: "inventory", element: <InventoryPage /> },
      { path: "boxes", element: <BoxManagementPage /> },
      { path: "categories", element: <CategoryManagementPage /> },
      { path: "transactions", element: <TransactionsPage /> },
      { path: "orders", element: <OrdersPage /> },
      { path: "transactions/:transactionId", element: <TransactionDetailPage /> },
      { path: "transactions/:transactionId/change-state", element: <TransactionDetailPage /> },
      { path: "deliveries", element: <Navigate to="/admin/deliveries/waybills" replace /> },
      { path: "deliveries/waybills", element: <DeliveriesPage /> },
      { path: "deliveries/carriers", element: <ShippingCarriersPage /> },
      { path: "grooming", element: <GroomingBookingsPage /> },
      { path: "grooming/services", element: <GroomingServicesPage /> },
      { path: "grooming/branches", element: <GroomingBranchesPage /> },
      { path: "grooming/schedule", element: <GroomingSchedulePage /> },
      { path: "staff", element: <StaffPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
  {
    path: "/",
    element: <CustomerLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "products", element: <SearchCategoryListingPage /> },
      { path: "category/:categorySlug", element: <SearchCategoryListingPage /> },
      { path: "products/:productSlug", element: <ProductDetailPage /> },
      { path: "pet-box", element: <RecommendationResultPage /> },
      { path: "pet-profile/create", element: <PetProfilePage /> },
      { path: "pet-profile/build-box", element: <RecommendationResultPage /> },
      { path: "checkout", element: <CartCheckoutPage /> },
      { path: "track-order", element: <PublicOrderTrackingPage /> },
      { path: "blog", element: <BlogPage /> },
      { path: "blog/:articleSlug", element: <BlogArticlePage /> },
      { path: "support", element: <SupportPage /> },
      { path: "support/contact", element: <Navigate to="/support#contact" replace /> },
      { path: "terms", element: <TermsPage /> },
      { path: "privacy", element: <PrivacyPage /> },
      { path: "delivery-policy", element: <DeliveryPolicyPage /> },
      { path: "returns", element: <ReturnsPolicyPage /> },
      { path: "payment/return", element: <PaymentReturnRedirect /> },
      { path: "payment/:orderId", element: <PaymentProcessingPage /> },
      { path: "account/subscriptions", element: <Protected><SubscriptionManagementPage /></Protected> },
      { path: "account/pets", element: <Protected><PetProfilesPage /></Protected> },
      { path: "account/orders/:orderCode", element: <Protected><OrderTrackingPage /></Protected> },
      { path: "grooming/book", element: <CustomerGroomingPage /> },
      { path: "account/addresses", element: <Protected><AccountAddressesPage /></Protected> },
      { path: "account/payment-methods", element: <Protected><AccountPaymentMethodsPage /></Protected> },
      { path: "account/overview", element: <Protected><AccountOverviewPage /></Protected> },
      { path: "shop", element: <LegacyShopRedirect /> },
      { path: "shop/:categorySlug", element: <SearchCategoryListingPage /> },
      { path: "shop/:categorySlug/:productId", element: <ProductDetailPage /> },
      { path: "pet-profile", element: <Navigate to="/pet-profile/create" replace /> },
      { path: "pet-profile/recommendations", element: <Navigate to="/pet-profile/build-box" replace /> },
      { path: "cart", element: <Navigate to="/checkout" replace /> },
      { path: "account", element: <Navigate to="/account/overview" replace /> },
      { path: "grooming", element: <Navigate to="/grooming/book" replace /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
])
