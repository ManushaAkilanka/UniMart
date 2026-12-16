import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { cancelOrder, cancelSellerOrder, completeSellerOrder, getOrderById } from '../utils/api';

const money = (amount) => `Rs. ${Number(amount || 0).toLocaleString('en-LK')}`;
const statusLabel = (status) => status.replaceAll('_', ' ');

export const OrderDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadOrder = useCallback(async () => {
    try {
      const response = await getOrderById(id);
      setOrder(response.data?.order || null);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load this order.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useEffect(() => {
    if (order?.status !== 'pending_payment') return undefined;
    const timer = window.setInterval(() => {
      loadOrder();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadOrder, order?.status]);

  const handleCancel = async () => {
    setBusy(true);
    try {
      await cancelOrder(id);
      await loadOrder();
    } catch (err) {
      setError(err.message || 'Could not cancel this order.');
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async (sellerOrderId) => {
    setBusy(true);
    try {
      await completeSellerOrder(id, sellerOrderId);
      await loadOrder();
    } catch (err) {
      setError(err.message || 'Could not complete this meetup.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelMeetup = async (sellerOrderId) => {
    setBusy(true);
    try {
      await cancelSellerOrder(id, sellerOrderId);
      await loadOrder();
    } catch (err) {
      setError(err.message || 'Could not cancel this meetup.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <p className="max-w-4xl mx-auto px-margin py-space-3xl text-on-surface-variant">
        Loading order…
      </p>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-margin md:px-margin-md lg:px-margin-lg py-space-xl">
      <Link to="/orders" className="font-label-md text-label-md text-secondary hover:underline">
        ← All orders
      </Link>
      {error && (
        <p role="alert" className="mt-space-md text-error">
          {error}
        </p>
      )}
      {!order ? (
        <p className="mt-space-lg text-on-surface-variant">Order not found.</p>
      ) : (
        <article className="mt-space-md bg-surface-container-lowest rounded-xl border border-outline-variant/20 p-space-lg">
          <div className="flex flex-wrap justify-between gap-space-sm border-b border-outline-variant/15 pb-space-md">
            <div>
              <p className="font-label-sm text-label-sm text-on-surface-variant">
                Order {order._id.slice(-8).toUpperCase()}
              </p>
              <h1 className="font-headline-xl text-headline-xl text-on-surface capitalize">
                {statusLabel(order.status)}
              </h1>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Placed {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>
            <p className="font-headline-lg text-headline-lg text-on-surface">
              {money(order.totalAmount)}
            </p>
          </div>

          {order.status === 'pending_payment' && (
            <div className="mt-space-md rounded-lg bg-amber-50 dark:bg-amber-950/30 p-space-md text-amber-900 dark:text-amber-200">
              PayHere is processing your payment. This page checks for updates automatically; do not
              pay again while it is pending.
            </div>
          )}
          {order.status === 'payment_issue' && (
            <div className="mt-space-md rounded-lg bg-error-container/40 p-space-md text-error">
              Payment needs manual review. Do not hand over items until UniMart resolves this
              payment.
            </div>
          )}

          <div className="mt-space-md flex flex-col gap-space-md">
            {order.sellerOrders?.map((sellerOrder) => {
              const isSeller = sellerOrder.sellerId?._id === user?._id;
              return (
                <section
                  key={sellerOrder._id}
                  className="rounded-lg bg-surface-container-low p-space-md"
                >
                  <div className="flex flex-wrap justify-between gap-space-sm">
                    <div>
                      <p className="font-label-md text-label-md text-on-surface">
                        {isSeller
                          ? 'Your meetup with the buyer'
                          : `Meet ${sellerOrder.sellerId?.fullName || 'the seller'}`}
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
                        <span>{money(item.price)}</span>
                      </li>
                    ))}
                  </ul>
                  {isSeller &&
                    ['awaiting_meetup', 'completing'].includes(sellerOrder.status) &&
                    (order.paymentMethod === 'cash' || order.paymentStatus === 'paid') && (
                      <Button
                        size="sm"
                        isLoading={busy}
                        onClick={() => handleComplete(sellerOrder._id)}
                        className="mt-space-sm"
                      >
                        Confirm meetup complete
                      </Button>
                    )}
                  {isSeller &&
                    sellerOrder.status === 'awaiting_meetup' &&
                    order.paymentMethod === 'cash' && (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={busy}
                        onClick={() => handleCancelMeetup(sellerOrder._id)}
                        className="mt-space-sm ml-space-xs"
                      >
                        Cancel meetup
                      </Button>
                    )}
                </section>
              );
            })}
          </div>

          <div className="mt-space-md border-t border-outline-variant/15 pt-space-md">
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {order.paymentMethod === 'cash'
                ? 'Pay cash directly to the seller at the selected public campus meetup. Inspect items before paying.'
                : `PayHere payment: ${statusLabel(order.paymentStatus)}. Online payments are received by UniMart and seller settlement is handled manually.`}
            </p>
            {(order.status === 'pending_payment' ||
              (order.status === 'awaiting_meetup' && order.paymentMethod === 'cash')) && (
              <Button
                variant="outline"
                size="sm"
                isLoading={busy}
                onClick={handleCancel}
                className="mt-space-sm"
              >
                Cancel order
              </Button>
            )}
          </div>
        </article>
      )}
    </div>
  );
};
