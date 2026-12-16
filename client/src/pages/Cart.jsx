import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { createOrder, getOrderPaymentOptions } from '../utils/api';

const money = (amount) => `Rs. ${Number(amount || 0).toLocaleString('en-LK')}`;

export const Cart = () => {
  const { items, total, removeFromCart, clearCart } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [payhereAvailable, setPayhereAvailable] = useState(false);
  const [payhereSandbox, setPayhereSandbox] = useState(true);
  const [paymentOptionsLoading, setPaymentOptionsLoading] = useState(true);
  const [contact, setContact] = useState({ phone: '', address: '', city: '' });
  const [meetupSpots, setMeetupSpots] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [paymentForm, setPaymentForm] = useState(null);
  const paymentFormRef = useRef(null);

  useEffect(() => {
    let active = true;
    getOrderPaymentOptions()
      .then((response) => {
        if (active) setPayhereAvailable(Boolean(response.data?.payhereAvailable));
        if (active) setPayhereSandbox(Boolean(response.data?.payhereSandbox));
      })
      .catch(() => {
        if (active) setPayhereAvailable(false);
      })
      .finally(() => {
        if (active) setPaymentOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (paymentForm) paymentFormRef.current?.submit();
  }, [paymentForm]);

  const handleCheckout = async (event) => {
    event.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: '/cart' } } });
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const response = await createOrder({
        paymentMethod,
        items: items.map((item) => ({
          listingId: item._id,
          meetupSpot: meetupSpots[item._id] || item.meetupSpots?.[0] || '',
        })),
        ...(paymentMethod === 'payhere' ? { contact } : {}),
      });

      clearCart();
      if (paymentMethod === 'payhere') {
        setPaymentForm(response.data.payment);
      } else {
        navigate(`/orders/${response.data.order._id}`);
      }
    } catch (err) {
      setError(err.message || 'Could not place your order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (paymentForm) {
    return (
      <div className="max-w-xl mx-auto py-space-3xl text-center">
        <h1 className="font-headline-xl text-headline-xl text-on-surface">
          Redirecting to PayHere
        </h1>
        <p className="font-body-md text-body-md text-on-surface-variant mt-space-sm">
          Your items are reserved while PayHere securely processes your payment.
        </p>
        <form ref={paymentFormRef} action={paymentForm.action} method="post">
          {Object.entries(paymentForm.fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <button type="submit" className="mt-space-lg text-secondary underline">
            Continue to PayHere
          </button>
        </form>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto py-space-3xl text-center">
        <span className="material-symbols-outlined text-5xl text-secondary">shopping_cart</span>
        <h1 className="font-headline-xl text-headline-xl text-on-surface mt-space-sm">
          Your cart is empty
        </h1>
        <p className="font-body-md text-body-md text-on-surface-variant mt-space-xs">
          Add fixed-price listings to arrange campus meetups and checkout together.
        </p>
        <Link to="/browse" className="inline-block mt-space-lg">
          <Button>Browse listings</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-margin md:px-margin-md lg:px-margin-lg py-space-xl">
      <div className="flex flex-wrap items-end justify-between gap-space-md mb-space-lg">
        <div>
          <p className="font-label-sm text-label-sm text-secondary uppercase tracking-wider">
            UniMart Checkout
          </p>
          <h1 className="font-headline-xl text-headline-xl text-on-surface">Your cart</h1>
        </div>
        <Link
          to="/browse"
          className="font-headline-sm text-headline-sm text-secondary hover:underline"
        >
          Continue browsing
        </Link>
      </div>

      <form
        onSubmit={handleCheckout}
        className="grid grid-cols-1 lg:grid-cols-3 gap-space-lg items-start"
      >
        <section className="lg:col-span-2 flex flex-col gap-space-sm" aria-label="Cart items">
          {items.map((item) => {
            const sellerName =
              typeof item.sellerId === 'object' ? item.sellerId?.fullName : 'Campus seller';
            const selectedSpot = meetupSpots[item._id] || item.meetupSpots[0] || '';
            return (
              <article
                key={item._id}
                className="bg-surface-container-lowest rounded-xl border border-outline-variant/20 p-space-md flex flex-col sm:flex-row gap-space-md"
              >
                {item.images?.[0]?.url ? (
                  <img
                    src={item.images[0].url}
                    alt=""
                    className="w-full sm:w-28 h-28 object-cover rounded-lg bg-surface-container"
                  />
                ) : (
                  <div className="w-full sm:w-28 h-28 rounded-lg bg-surface-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-3xl text-on-surface-variant">
                      image
                    </span>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-space-sm">
                    <div>
                      <h2 className="font-headline-md text-headline-md text-on-surface">
                        {item.title}
                      </h2>
                      <p className="font-body-sm text-body-sm text-on-surface-variant">
                        {sellerName} · {item.campus}
                      </p>
                    </div>
                    <strong className="font-headline-md text-headline-md text-on-surface whitespace-nowrap">
                      {money(item.price)}
                    </strong>
                  </div>
                  <label className="block mt-space-sm font-label-sm text-label-sm text-on-surface">
                    Campus meetup spot
                    {item.meetupSpots?.length ? (
                      <select
                        value={selectedSpot}
                        onChange={(event) =>
                          setMeetupSpots((current) => ({
                            ...current,
                            [item._id]: event.target.value,
                          }))
                        }
                        className="mt-1 block w-full sm:max-w-md h-10 rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-space-sm text-on-surface"
                      >
                        {item.meetupSpots.map((spot) => (
                          <option key={spot} value={spot}>
                            {spot}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="block text-error mt-1">
                        Seller has not listed a meetup spot.
                      </span>
                    )}
                  </label>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item._id)}
                    className="mt-space-sm font-label-sm text-label-sm text-error hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </article>
            );
          })}
        </section>

        <aside className="bg-surface-container-lowest rounded-xl border border-outline-variant/20 p-space-lg flex flex-col gap-space-md">
          <h2 className="font-headline-lg text-headline-lg text-on-surface">Payment & meetup</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Mixed-seller carts are split into separate seller meetups. Meet in a public campus place
            and inspect each item.
          </p>

          <label className="flex gap-space-sm items-start p-space-sm rounded-lg border border-outline-variant/30 cursor-pointer">
            <input
              type="radio"
              name="payment"
              value="cash"
              checked={paymentMethod === 'cash'}
              onChange={() => setPaymentMethod('cash')}
              className="mt-1 accent-secondary"
            />
            <span>
              <strong className="block font-label-md text-label-md text-on-surface">
                Cash at campus meetup
              </strong>
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Pay the seller in person when you meet. No delivery or cash-on-delivery.
              </span>
            </span>
          </label>

          <label
            className={`flex gap-space-sm items-start p-space-sm rounded-lg border border-outline-variant/30 ${payhereAvailable ? 'cursor-pointer' : 'opacity-60'}`}
          >
            <input
              type="radio"
              name="payment"
              value="payhere"
              checked={paymentMethod === 'payhere'}
              disabled={!payhereAvailable || paymentOptionsLoading}
              onChange={() => setPaymentMethod('payhere')}
              className="mt-1 accent-secondary"
            />
            <span>
              <strong className="block font-label-md text-label-md text-on-surface">
                Pay online with PayHere
              </strong>
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                {payhereAvailable
                  ? 'Pay securely before meeting. UniMart receives the payment; seller settlement is handled manually.'
                  : 'Currently unavailable. The site operator must configure PayHere credentials and a public HTTPS notification URL.'}
              </span>
              {payhereAvailable && payhereSandbox && (
                <span className="block font-body-sm text-body-sm text-amber-700 dark:text-amber-300 mt-1">
                  Sandbox mode: no live payment will be charged.
                </span>
              )}
            </span>
          </label>

          {paymentMethod === 'payhere' && (
            <div className="flex flex-col gap-space-sm">
              <label className="font-label-sm text-label-sm text-on-surface">
                Phone number
                <input
                  required
                  type="tel"
                  autoComplete="tel"
                  value={contact.phone}
                  onChange={(event) =>
                    setContact((value) => ({ ...value, phone: event.target.value }))
                  }
                  className="mt-1 block w-full h-10 rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-space-sm"
                />
              </label>
              <label className="font-label-sm text-label-sm text-on-surface">
                Billing address
                <input
                  required
                  autoComplete="street-address"
                  value={contact.address}
                  onChange={(event) =>
                    setContact((value) => ({ ...value, address: event.target.value }))
                  }
                  className="mt-1 block w-full h-10 rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-space-sm"
                />
              </label>
              <label className="font-label-sm text-label-sm text-on-surface">
                City
                <input
                  required
                  autoComplete="address-level2"
                  value={contact.city}
                  onChange={(event) =>
                    setContact((value) => ({ ...value, city: event.target.value }))
                  }
                  className="mt-1 block w-full h-10 rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-space-sm"
                />
              </label>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Billing details are sent to PayHere for payment and are not saved in your UniMart
                order.
              </p>
            </div>
          )}

          <div className="border-t border-outline-variant/20 pt-space-md flex justify-between font-headline-md text-headline-md">
            <span>Total</span>
            <span>{money(total)}</span>
          </div>
          {error && (
            <p role="alert" className="font-body-sm text-body-sm text-error">
              {error}
            </p>
          )}
          {!isAuthenticated && (
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              You’ll be asked to sign in before placing your order.
            </p>
          )}
          <Button
            type="submit"
            isLoading={submitting}
            disabled={items.some((item) => !item.meetupSpots?.length)}
            className="w-full"
          >
            {paymentMethod === 'payhere' ? 'Continue to PayHere' : 'Place order'}
          </Button>
        </aside>
      </form>
    </div>
  );
};
