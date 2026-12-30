import React from 'react';
import './MyBatchs.css';
import ActiveBatches from './ActiveBatches';

const MyBatchs = () => {
    return (
        <div className="pz-frame tb-page">
            <header className="pz-page-head">
                <div>
                    <h1>My batches</h1>
                    <p>Every batch you teach</p>
                </div>
            </header>
            <ActiveBatches />
        </div>
    );
};

export default MyBatchs;
