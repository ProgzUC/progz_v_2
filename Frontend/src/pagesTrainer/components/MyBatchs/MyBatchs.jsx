import React from 'react';
import './MyBatchs.css';
import ActiveBatches from './ActiveBatches';

const MyBatchs = () => {
    return (
        <div className="tb-page">
            <header className="tb-page-head">
                <div>
                    <p>Assigned cohorts</p>
                    <h1>My Batches</h1>
                </div>
            </header>
            <ActiveBatches />
        </div>
    );
};

export default MyBatchs;
