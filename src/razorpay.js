import React, { useState } from 'react';
import axios from 'axios';

const RazorpayPayment = ({ campaignId, billboardId, amount, userId }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Step 1: Load Razorpay Script
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Step 2: Create Order from Backend
  const createOrder = async () => {
    try {
      const response = await axios.post('http://localhost:2025/api/v1/admin/create-order', {
        campaignId,
        billboardId,
        amount,
        userId: userId // Get from auth/localStorage
      },{
        withCredentials: true
      });

      return response.data;
    } catch (err) {
      setError('Failed to create order: ' + err.message);
      throw err;
    }
  };

  // Step 3: Handle Payment Success & Verify Signature
  const handlePaymentSuccess = async (response) => {
    try {
      setLoading(true);
      
      // response contains:
      // - response.razorpay_order_id (Order ID)
      // - response.razorpay_payment_id (Payment ID) <-- THIS IS WHAT YOU GET
      // - response.razorpay_signature (Signature for verification)

      console.log('Payment Response:', {
        orderId: response.razorpay_order_id,
        paymentId: response.razorpay_payment_id,
        signature: response.razorpay_signature
      });

      // Send to backend for verification
      const verifyResponse = await axios.post(
        'http://localhost:2025/api/v1/admin/verify-payment',
        {
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
          transactionId: window.transactionId // Stored when creating order
        },{
        withCredentials: true
      }
      );

      if (verifyResponse.data.success) {
        alert('Payment successful and verified!');
        // Redirect or update UI
      }
    } catch (err) {
      setError('Payment verification failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 4: Open Razorpay Checkout
  const openRazorpayCheckout = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load script
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        setError('Failed to load Razorpay script');
        return;
      }

      // Create order
      const orderData = await createOrder();
      window.transactionId = orderData.transactionId; // Store for verification

      // Razorpay options
      const options = {
        key: "rzp_test_RscH8M1YsSPcXB",//process.env.REACT_APP_RAZORPAY_KEY_ID, // From .env
        amount: Math.round(amount * 100), // Amount in paise
        currency: 'INR',
        name: 'Billboard Booking',
        description: `Campaign: ${campaignId}`,
        order_id: orderData.order.id, // Order ID from backend
        
        // This is called when payment is successful
        handler: handlePaymentSuccess,
        
        // Prefill user details (optional)
        prefill: {
          name: 'Customer Name',
          email: 'customer@example.com',
          contact: '9876543210'
        },
        
        // Theme customization
        theme: {
          color: '#3399cc'
        },
        
        // Callback for errors
        modal: {
          ondismiss: () => {
            setError('Payment cancelled by user');
            setLoading(false);
          }
        }
      };

      // Open Razorpay checkout
      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 bg-white rounded shadow-lg">
      <h2 className="text-2xl font-bold mb-4">Pay for Campaign</h2>
      
      <div className="mb-4">
        <p className="text-gray-700">Amount: <span className="font-bold">₹{amount}</span></p>
        <p className="text-gray-600 text-sm">Campaign ID: {campaignId}</p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-100 text-red-700 rounded">
          {error}
        </div>
      )}

      <button
        onClick={openRazorpayCheckout}
        disabled={loading}
        className="w-full bg-blue-600 text-white font-bold py-2 rounded hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? 'Processing...' : 'Pay Now'}
      </button>
    </div>
  );
};

export default RazorpayPayment;