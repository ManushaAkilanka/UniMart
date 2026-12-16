import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const CartContext = createContext(null);
const STORAGE_KEY = 'unimart-cart';

function readCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export const CartProvider = ({ children }) => {
  const [items, setItems] = useState(readCart);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addToCart = useCallback((listing) => {
    if (
      listing?.listingType !== 'sale' ||
      listing?.priceMode !== 'fixed' ||
      listing?.status !== 'active' ||
      !listing?.meetupSpots?.length
    ) {
      throw new Error(
        'Only available fixed-price sale listings with campus meetup spots can be added.'
      );
    }

    const cartItem = {
      _id: listing._id,
      title: listing.title,
      price: listing.price,
      listingType: listing.listingType,
      priceMode: listing.priceMode,
      status: listing.status,
      sellerId: listing.sellerId,
      campus: listing.campus,
      meetupSpots: listing.meetupSpots,
      images: listing.images || [],
    };

    setItems((current) =>
      current.some((item) => item._id === cartItem._id) ? current : [...current, cartItem]
    );
  }, []);

  const removeFromCart = useCallback((listingId) => {
    setItems((current) => current.filter((item) => item._id !== listingId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  return (
    <CartContext.Provider
      value={{
        items,
        count: items.length,
        total: items.reduce((sum, item) => sum + (Number(item.price) || 0), 0),
        addToCart,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
};
