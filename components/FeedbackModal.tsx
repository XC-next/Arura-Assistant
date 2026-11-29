import React, { useState } from 'react';
import { Modal } from './Modal';
import { db, auth } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const [feedback, setFeedback] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!feedback.trim() || isSubmitting) return;
    
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'feedbacks'), {
        text: feedback,
        userId: auth.currentUser?.uid || 'anonymous',
        userEmail: auth.currentUser?.email || 'anonymous',
        createdAt: serverTimestamp()
      });
      setIsSubmitted(true);
      setTimeout(() => {
          setIsSubmitted(false);
          setFeedback('');
          onClose();
      }, 2000);
    } catch (error) {
      console.error("Error submitting feedback: ", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleSubmit}
      title="TRANSMIT FEEDBACK"
    >
        {isSubmitted ? (
            <div className="flex flex-col items-center justify-center py-8 text-green-400 animate-pulse">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 mb-2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="font-display tracking-widest">TRANSMISSION SUCCESSFUL</p>
            </div>
        ) : (
            <div className="space-y-4 w-full">
                <p className="text-sm text-gray-400">Please describe your experience or report system anomalies.</p>
                <textarea 
                    className="w-full h-32 bg-black/10 dark:bg-black/50 border border-arura-cyan/30 rounded p-3 text-gray-800 dark:text-white focus:border-arura-cyan focus:ring-1 focus:ring-arura-cyan outline-none resize-none"
                    placeholder="Enter feedback..."
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    disabled={isSubmitting}
                />
            </div>
        )}
    </Modal>
  );
};