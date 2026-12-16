import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import {
  cancelOrder,
  cancelSellerOrder,
  completeSellerOrder,
  getMyOrders,
  getSalesOrders,
} from '../utils/api';

const money = (amount) => `Rs. ${Number(amount || 0).toLocaleString('en-LK')}`;
const statusLabel = (status) => status.replaceAll('_', ' ');

export const Orders = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState('purchases');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyOrder, setBusyOrder] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = tab === 'purchases' ? await getMyOrders() : await getSalesOrders();
      setOrders(response.data?.orders || []);
    } catch (err) {
      setError(err.message || 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCancel = async (order) => {
    setBusyOrder(order._id);
    setError('');
    try {
      await cancelOrder(order._id);
      await loadOrders();
    } catch (err) {
      setError(err.message || 'Could not cancel this order.');
    } finally {
      setBusyOrder('');
    }
  };

  const handleComplete = async (order, sellerOrder) => {
    const key = `${order._id}:${sellerOrder._id}`;
    setBusyOrder(key);
    setError('');
    try {
      await completeSellerOrder(order._id, sellerOrder._id);
      await loadOrders();
    } catch (err) {
      setError(err.message || 'Could not complete this meetup.');
    } finally {
      setBusyOrder('');
    }
  };

  const handleCancelMeetup = async (order, sellerOrder) => {
    const key = `${order._id}:${sellerOrder._id}`;
    setBusyOrder(key);
    setError('');
    try {
      await cancelSellerOrder(order._id, sellerOrder._id);
      await loadOrders();
    } catch (err) {
      setError(err.message || 'Could not cancel this meetup.');
    } finally {
      setBusyOrder('');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-margin md:px-margin-md lg:px-margin-lg py-space-xl">
      <div className="flex flex-wrap items-end justify-between gap-space-md mb-space-lg">
        <div>
          <p className="font-label-sm text-label-sm text-secondary uppercase tracking-wider">
            Campus trades
          </p>
          <h1 className="font-headline-xl text-headline-xl text-on-surface">Orders</h1>
        </div>
        <Link
          to="/cart"
          className="font-headline-sm text-headline-sm text-secondary hover:underline"
        >
          View cart
        </Link>
      </div>

      <div
        className="inline-flex p-1 bg-surface-container rounded-lg mb-space-lg"
        role="tablist"
        aria-label="Order type"
      >
        {[
          ['purchases', 'My purchases'],
          ['sales', 'Sales to fulfill'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`px-space-md py-space-sm rounded-md font-label-md text-label-md ${tab === value ? 'bg-surface-container-lowest text-on-surface shadow-sm' : 'text-on-surface-variant'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mb-space-md font-body-sm text-body-sm text-error">
          {error}
        </p>
      )}
      {loading ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Loading orders…</p>
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant/50 p-space-xl text-center">
          <p className="font-headline-md text-headline-md text-on-surface">
            {tab === 'purchases' ? 'No purchases yet' : 'No sales to fulfill'}
          </p>
          <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
            {tab === 'purchases'
              ? 'Items you order will appear here.'
              : 'Orders for your listings will appear here.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-space-md">
          {orders.map((order) => {
            const isBuyer = order.buyerId?._id === user?._id;
            const canCancel =
              tab === 'purchases' &&
              (order.status === 'pending_payment' ||
                (order.status === 'awaiting_meetup' && order.paymentMethod === 'cash'));
            return (
              <article
                key={order._id}
                className="bg-surface-container-lowest rounded-xl border border-outline-variant/20 p-space-lg"
              >
                <div className="flex flex-wrap justify-between gap-space-sm border-b border-outline-variant/15 pb-space-sm">
                  <div>
                    <p className="font-label-sm text-label-sm text-on-surface-variant">
                      Order {order._id.slice(-8).toUpperCase()} ·{' '}
                      {new Date(order.createdAt).toLocaleDateString()}
                    </p>
                    {tab === 'sales' && (
                      <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                        Buyer: {order.buyerId?.fullName || 'Student'}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-headline-md text-headline-md text-on-surface">
                      {money(order.totalAmount)}
                    </p>
                    <p className="font-label-sm text-label-sm capitalize text-secondary">
                      {statusLabel(order.status)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-space-md mt-space-md">
                  {order.sellerOrders?.map((sellerOrder) => (
                    <section
                      key={sellerOrder._id}
                      className="rounded-lg bg-surface-container-low p-space-md"
                    >
                      <div className="flex flex-wrap justify-between gap-space-sm">
                        <div>
                          <p className="font-label-md text-label-md text-on-surface">
                            {isBuyer
                              ? `Seller: ${sellerOrder.sellerId?.fullName || 'Student'}`
                              : 'Your meetup'}
                          </p>
                          <p className="font-body-sm text-body-sm text-on-surface-variant">
                            {sellerOrder.meetupSpot} · {sellerOrder.campus}
                          </p>
                        </div>
                        <span className="font-label-sm text-label-sm text-secondary capitalize">
                          {statusLabel(sellerOrder.status)}
                        </span>
                      </div>
                      <ul className="mt-space-sm flex flex-col gap-1">
                        {sellerOrder.items.map((item) => (
                          <li
                            key={item.listingId}
                            className="flex justify-between gap-space-sm font-body-sm text-body-sm text-on-surface"
                          >
                            <span>{item.title}</span>
                            <span className="whitespace-nowrap">{money(item.price)}</span>
                          </li>
                        ))}
                      </ul>
                      {tab === 'sales' &&
                        ['awaiting_meetup', 'completing'].includes(sellerOrder.status) &&
                        (order.paymentMethod === 'cash' || order.paymentStatus === 'paid') && (
                          <Button
                            size="sm"
                            className="mt-space-sm"
                            isLoading={busyOrder === `${order._id}:${sellerOrder._id}`}
                            onClick={() => handleComplete(order, sellerOrder)}
                          >
                            Confirm meetup complete
                          </Button>
                        )}
                      {tab === 'sales' &&
                        sellerOrder.status === 'awaiting_meetup' &&
                        order.paymentMethod === 'cash' && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-space-sm ml-space-xs"
                            isLoading={busyOrder === `${order._id}:${sellerOrder._id}`}
                            onClick={() => handleCancelMeetup(order, sellerOrder)}
                          >
                            Cancel meetup
                          </Button>
                        )}
                    </section>
                  ))}
                </div>

                <div className="flex flex-wrap justify-between items-center gap-space-sm mt-space-md">
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {order.paymentMethod === 'cash'
                      ? 'Cash is paid directly to the seller at the campus meetup.'
                      : `PayHere · ${statusLabel(order.paymentStatus)}${order.paymentStatus === 'paid' ? ' · Seller settlement is handled manually by UniMart.' : ''}`}
                  </p>
                  {canCancel && (
                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={busyOrder === order._id}
                      onClick={() => handleCancel(order)}
                    >
                      Cancel order
                    </Button>
                  )}
                  {tab === 'purchases' && (
                    <Link to={`/orders/${order._id}`} className="text-secondary underline">
                      View order
                    </Link>
                  )}
                </div>
                {order.status === 'payment_issue' && (
                  <p className="mt-space-sm font-body-sm text-body-sm text-error">
                    Payment needs manual review. Do not hand over items until UniMart resolves this
                    payment.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
