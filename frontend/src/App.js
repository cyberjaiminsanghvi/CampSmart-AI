/**
 * Root App - routing + global UI providers.
 */
import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { StoreProvider } from "@/lib/store";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import AuthModal from "@/components/AuthModal";
import CartDrawer from "@/components/CartDrawer";
import ChatPopup from "@/components/ChatPopup";

import Home from "@/pages/Home";
import Shop from "@/pages/Shop";
import Category from "@/pages/Category";
import Product from "@/pages/Product";
import Checkout from "@/pages/Checkout";
import { OrdersList, OrderDetail } from "@/pages/Orders";
import { Account, Wishlist, About, Blog, FAQ, Contact } from "@/pages/Misc";
import ImageSearch from "@/pages/ImageSearch";
import Admin from "@/pages/Admin";

function Layout({ children }) {
  const loc = useLocation();
  const isAdmin = loc.pathname.startsWith("/admin");
  return (
    <>
      {!isAdmin && <Nav/>}
      {children}
      {!isAdmin && <Footer/>}
      <AuthModal/>
      <CartDrawer/>
      <ChatPopup/>
    </>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <StoreProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<Home/>}/>
              <Route path="/shop" element={<Shop/>}/>
              <Route path="/category/:slug" element={<Category/>}/>
              <Route path="/visual-search" element={<ImageSearch/>}/>
              <Route path="/product/:slug" element={<Product/>}/>
              <Route path="/checkout" element={<Checkout/>}/>
              <Route path="/orders" element={<OrdersList/>}/>
              <Route path="/orders/:id" element={<OrderDetail/>}/>
              <Route path="/account" element={<Account/>}/>
              <Route path="/wishlist" element={<Wishlist/>}/>
              <Route path="/about" element={<About/>}/>
              <Route path="/blog" element={<Blog/>}/>
              <Route path="/faq" element={<FAQ/>}/>
              <Route path="/contact" element={<Contact/>}/>
              <Route path="/admin/*" element={<Admin/>}/>
            </Routes>
          </Layout>
        </StoreProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
