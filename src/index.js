import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import RazorpayPayment from './razorpay';

import reportWebVitals from './reportWebVitals';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    {/* <App /> */}
    <RazorpayPayment 
    campaignId={"694160a1a7d1782a3c01b834"}
    billboardId={"6940fb4b3bd840c4e80c2dca"}
    amount={10}
    userId={"6937be1cac44a3b2cdf10228"}
    />
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
