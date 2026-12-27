import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import About from './pages/About.jsx';
import Account from './pages/Account.jsx';
import Cart from './pages/Cart.jsx';
import Catalog from './pages/Catalog.jsx';
import Checkout from './pages/Checkout.jsx';
import Contacts from './pages/Contacts.jsx';
import Delivery from './pages/Delivery.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Home from './pages/Home.jsx';
import NotFound from './pages/NotFound.jsx';
import OrderSuccess from './pages/OrderSuccess.jsx';
import ProductDetails from './pages/ProductDetails.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import AdminBookings from './pages/AdminBookings.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AdminOrders from './pages/AdminOrders.jsx';
import AdminProducts from './pages/AdminProducts.jsx';
import AdminReviews from './pages/AdminReviews.jsx';
import { ProductsProvider } from './context/ProductsContext.jsx';
import { ReviewsProvider } from './context/ReviewsContext.jsx';

export default function App() {
  return (
    <ReviewsProvider>
      <ProductsProvider>
        <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="catalog" element={<Catalog />} />
          <Route path="catalog/:id" element={<ProductDetails />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order-success" element={<OrderSuccess />} />
          <Route path="account" element={<Account />} />
          <Route path="about" element={<About />} />
          <Route path="delivery" element={<Delivery />} />
          <Route path="contacts" element={<Contacts />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="admin" element={<AdminDashboard />} />
          <Route path="admin/bookings" element={<AdminBookings />} />
          <Route path="admin/orders" element={<AdminOrders />} />
          <Route path="admin/products" element={<AdminProducts />} />
          <Route path="admin/reviews" element={<AdminReviews />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </ProductsProvider>
    </ReviewsProvider>
  );
}
