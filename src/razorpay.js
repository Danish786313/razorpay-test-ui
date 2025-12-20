import React, { useState } from 'react';
import axios from 'axios';

const RazorpayPayment = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [previewDataJson, setPreviewDataJson] = useState('');
  const [transactionData, setTransactionData] = useState(null);
  const [razorpayOrder, setRazorpayOrder] = useState(null);

  // Step 1: Load Razorpay Script
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Step 2: Save Campaign and Create Order
  const saveCampaign = async () => {
    try {
      setLoading(true);
      setError(null);
      setSuccess(null);

      // Parse previewData from JSON text box
      let previewData;
      try {
        previewData = JSON.parse(previewDataJson);
      } catch (parseError) {
        throw new Error('Invalid JSON format. Please check your previewData.');
      }

      // Validate required fields
      if (!previewData?.totals?.overall?.amountWithTax) {
        throw new Error('previewData must contain totals.overall.amountWithTax');
      }

      const response = await axios.post(
        'http://localhost:2025/api/v1/admin/campaign/save-campaign',
        { previewData },
        {
          withCredentials: true,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY5MzdiZGE1Yzk5ZDFiMzI4OGY4M2RiNiIsImVtYWlsIjoiYWRtaW5pbGFuYXRpQG1haWxpbmF0b3IuY29tIiwicm9sZSI6IlNVUEVSX0FETUlOIiwicHVycG9zZSI6IkFDQ0VTU19UT0tFTiIsInRpbWVzdGFtcCI6MTc2NjIxNDI4NTY0OSwiaWF0IjoxNzY2MjE0Mjg1LCJleHAiOjE3NjYzMDA2ODV9.fTiP7OAEl8QI_Q7mA-vjy8HXtKZRsIR1YFBUsqXY7YU`
          }
        }
      );

      if (response.data && response.data.data) {
        const { transaction, razorpayOrder: order } = response.data.data;
        
        console.log("======================================",transaction, response.data.data)
        setTransactionData(transaction);
        setRazorpayOrder(order);

        return {
          transaction,
          order
        };
      } else {
        throw new Error('Invalid response from server');
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || err.message || 'Failed to save campaign';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Handle Payment Success & Verify Signature
  const handlePaymentSuccess = async (response) => {
    try {
      setLoading(true);
      setError(null);
      
      // response contains:
      // - response.razorpay_order_id (Order ID)
      // - response.razorpay_payment_id (Payment ID)
      // - response.razorpay_signature (Signature for verification)

      console.log('Payment Response:', {
        orderId: response.razorpay_order_id,
        paymentId: response.razorpay_payment_id,
        signature: response.razorpay_signature
      }, transactionData);

      // if (!transactionData || !transactionData._id) {
      //   throw new Error('Transaction data not found. Please save campaign first.');
      // }

      // Send to backend for verification
      const verifyResponse = await axios.post(
        'http://localhost:2025/api/v1/admin/campaign/verify-payment',
        {
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
          transactionId: transactionData.transactionId
        },
        {
          withCredentials: true,
          headers: {
            'Content-Type': 'application/json',
            // Add authorization header if needed
            'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY5MzdiZGE1Yzk5ZDFiMzI4OGY4M2RiNiIsImVtYWlsIjoiYWRtaW5pbGFuYXRpQG1haWxpbmF0b3IuY29tIiwicm9sZSI6IlNVUEVSX0FETUlOIiwicHVycG9zZSI6IkFDQ0VTU19UT0tFTiIsInRpbWVzdGFtcCI6MTc2NjIxNDI4NTY0OSwiaWF0IjoxNzY2MjE0Mjg1LCJleHAiOjE3NjYzMDA2ODV9.fTiP7OAEl8QI_Q7mA-vjy8HXtKZRsIR1YFBUsqXY7YU`
          }
        }
      );

      if (verifyResponse.data && verifyResponse.data.success) {
        setSuccess('Payment successful and verified!');
        // You can redirect or update UI here
        console.log('Verification Response:', verifyResponse.data);
      } else {
        throw new Error(verifyResponse.data?.message || 'Payment verification failed');
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || err.message || 'Payment verification failed';
      setError(errorMessage);
      console.error('Verification Error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Step 4: Open Razorpay Checkout
  const openRazorpayCheckout = async () => {
  try {
    setLoading(true);
    setError(null);
    setSuccess(null);

    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded) {
      setError('Failed to load Razorpay script');
      return;
    }

    // Save campaign and create order
    const { transaction, order } = await saveCampaign();

    if (!order || !order.orderId) {
      throw new Error('Failed to get Razorpay order ID');
    }

    const discountAmount = transaction.discountAmount || 0;
    const finalAmount = transaction.amount;

    // Create handler with transaction in closure
    const paymentSuccessHandler = async (response) => {
      try {
        setLoading(true);
        setError(null);
        
        console.log('Payment Response:', {
          orderId: response.razorpay_order_id,
          paymentId: response.razorpay_payment_id,
          signature: response.razorpay_signature
        }, transaction); // transaction is available here

        const verifyResponse = await axios.post(
          'http://localhost:2025/api/v1/admin/campaign/verify-payment',
          {
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
            transactionId: transaction.transactionId // Use transaction from closure
          },
          {
            withCredentials: true,
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY5MzdiZGE1Yzk5ZDFiMzI4OGY4M2RiNiIsImVtYWlsIjoiYWRtaW5pbGFuYXRpQG1haWxpbmF0b3IuY29tIiwicm9sZSI6IlNVUEVSX0FETUlOIiwicHVycG9zZSI6IkFDQ0VTU19UT0tFTiIsInRpbWVzdGFtcCI6MTc2NjIxNDI4NTY0OSwiaWF0IjoxNzY2MjE0Mjg1LCJleHAiOjE3NjYzMDA2ODV9.fTiP7OAEl8QI_Q7mA-vjy8HXtKZRsIR1YFBUsqXY7YU`

            }
          }
        );

        if (verifyResponse.data && verifyResponse.data.success) {
          setSuccess('Payment successful and verified!');
          console.log('Verification Response:', verifyResponse.data);
        } else {
          throw new Error(verifyResponse.data?.message || 'Payment verification failed');
        }
      } catch (err) {
        const errorMessage = err.response?.data?.message || err.message || 'Payment verification failed';
        setError(errorMessage);
        console.error('Verification Error:', err);
      } finally {
        setLoading(false);
      }
    };

    const options = {
      key: process.env.REACT_APP_RAZORPAY_KEY_ID || "rzp_test_jDldpfkR2IrLGM",
      amount: Math.round(finalAmount * 100),
      currency: 'INR',
      name: 'Billboard Campaign Booking',
      description: `Campaign Payment - Transaction: ${transaction.transactionId}`,
      order_id: order.orderId,
      handler: paymentSuccessHandler, // Use local handler
      prefill: {
        name: 'Customer Name',
        email: 'customer@example.com',
        contact: '9876543210'
      },
      theme: {
        color: '#3399cc'
      },
      modal: {
        ondismiss: () => {
          setError('Payment cancelled by user');
          setLoading(false);
        }
      }
    };

    const razorpay = new window.Razorpay(options);
    razorpay.on('payment.failed', (response) => {
      setError(`Payment failed: ${response.error.description || response.error.reason}`);
      setLoading(false);
    });
    razorpay.open();
  } catch (err) {
    const errorMessage = err.response?.data?.message || err.message || 'Failed to process payment';
    setError(errorMessage);
    console.error('Payment Error:', err);
  } finally {
    setLoading(false);
  }
};

  // Sample previewData structure (for reference)
  const samplePreviewData = {
    campaignName: "Test Campaign",
    userId: "user_id_here",
    mediaId: "media_id_here",
    about: "Campaign description",
    billboardIds: ["billboard_id_1", "billboard_id_2"],
    billboards: [
      { screenId: "screen1", screenName: "Screen 1", city: "City 1" }
    ],
    dates: ["2024-01-01", "2024-01-02"],
    customDuration: 30,
    status: "PENDING",
    startDate: "2024-01-01",
    endDate: "2024-01-02",
    billboardsData: [
      {
        billboardId: "billboard_id_1",
        processedSlots: [
          {
            hour: 10,
            date: "2024-01-01",
            repetitions: 5,
            basePrice: 100,
            multiplier: 1.2,
            duration: 30,
            slotPrice: 120,
            totalSlotAmount: 600,
            playTimings: []
          }
        ]
      }
    ],
    totals: {
      overall: {
        amountWithTax: 1000,
        discountAmount: 0,
        totalBaseAmount: 800,
        amountWithoutTax: 800,
        totalTax: 200,
        totalDistributedAmount: 1000
      }
    },
    mediaDetails: {
      mediaType: "image",
      mediaDuration: 30,
      mediaUrl: "url_here",
      thumbnail: "thumbnail_here"
    },
    isTesting: false,
    isQrIncluded: false,
    qrInfo: null,
    coupon: null,
    discountAmount: 0
  };

  return (
    <div className="p-6 bg-white rounded shadow-lg max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-4">Campaign Payment Gateway</h2>
      
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Preview Data (JSON):
        </label>
        <textarea
          value={previewDataJson}
          onChange={(e) => setPreviewDataJson(e.target.value)}
          placeholder="Paste your previewData JSON here..."
          className="w-full h-64 p-3 border border-gray-300 rounded-md font-mono text-sm"
        />
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => setPreviewDataJson(JSON.stringify(samplePreviewData, null, 2))}
            className="text-sm text-blue-600 hover:text-blue-800 underline"
          >
            Load Sample Data
          </button>
          <button
            onClick={() => {
              try {
                const parsed = JSON.parse(previewDataJson);
                setPreviewDataJson(JSON.stringify(parsed, null, 2));
                alert('JSON is valid!');
              } catch (e) {
                alert('Invalid JSON: ' + e.message);
              }
            }}
            className="text-sm text-green-600 hover:text-green-800 underline"
          >
            Validate JSON
          </button>
        </div>
      </div>

      {transactionData && (
        <div className="mb-4 p-4 bg-blue-50 rounded border border-blue-200">
          <h3 className="font-semibold text-blue-900 mb-2">Transaction Details:</h3>
          <p className="text-sm text-gray-700">
            <strong>Transaction ID:</strong> {transactionData.transactionId}<br/>
            <strong>Amount:</strong> ₹{transactionData.amount}<br/>
            <strong>Discount:</strong> ₹{transactionData.discountAmount || 0}<br/>
            <strong>Status:</strong> {transactionData.paymentStatus}
          </p>
        </div>
      )}

      {razorpayOrder && (
        <div className="mb-4 p-4 bg-green-50 rounded border border-green-200">
          <h3 className="font-semibold text-green-900 mb-2">Razorpay Order Created:</h3>
          <p className="text-sm text-gray-700">
            <strong>Order ID:</strong> {razorpayOrder.orderId}<br/>
            <strong>Amount:</strong> ₹{razorpayOrder.amount}<br/>
            <strong>Currency:</strong> {razorpayOrder.currency}
          </p>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 bg-red-100 text-red-700 rounded border border-red-300">
          <strong>Error:</strong> {error}
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-green-100 text-green-700 rounded border border-green-300">
          <strong>Success:</strong> {success}
        </div>
      )}

      <button
        onClick={openRazorpayCheckout}
        disabled={loading || !previewDataJson.trim()}
        className="w-full bg-blue-600 text-white font-bold py-3 px-4 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? 'Processing...' : 'Save Campaign & Pay Now'}
      </button>

      <div className="mt-4 text-xs text-gray-500">
        <p><strong>Note:</strong> Make sure to paste valid previewData JSON in the text box above.</p>
        <p>The API will:</p>
        <ol className="list-decimal list-inside mt-1 space-y-1">
          <li>Check wallet balance</li>
          <li>Save campaign data</li>
          <li>Create Razorpay order</li>
          <li>Open payment gateway</li>
          <li>Verify payment on success</li>
        </ol>
      </div>
    </div>
  );
};

export default RazorpayPayment;

