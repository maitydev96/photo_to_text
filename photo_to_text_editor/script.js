const imageInput = document.getElementById('imageInput');
const previewContainer = document.getElementById('previewContainer');
const previewImage = document.getElementById('previewImage');
const convertBtn = document.getElementById('convertBtn');
const resultContainer = document.getElementById('resultContainer');
const resultText = document.getElementById('resultText');
const loadingDiv = document.getElementById('loadingDiv');
const errorMessage = document.getElementById('errorMessage');
const successMessage = document.getElementById('successMessage');
const uploadArea = document.querySelector('.upload-area');

// Drag and drop functionality
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFileSelect(files[0]);
    }
});

imageInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFileSelect(e.target.files[0]);
    }
});

function handleFileSelect(file) {
    hideMessages();
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
        showError('Please select a valid image file.');
        return;
    }

    // Validate file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
        showError('File size too large. Please select an image under 10MB.');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        previewContainer.style.display = 'block';
        convertBtn.disabled = false;
        resultContainer.style.display = 'none';
    };
    reader.readAsDataURL(file);
}

async function convertImage() {
    if (!previewImage.src) {
        showError('Please select an image first.');
        return;
    }

    console.log('Starting conversion process...');
    hideMessages();
    showLoading();
    convertBtn.disabled = true;

    try {
        // Check if Tesseract is available
        if (typeof Tesseract === 'undefined') {
            throw new Error('Tesseract library not loaded');
        }

        console.log('Tesseract available, starting OCR...');
        
        // Use enhanced OCR function
        const language = getSelectedLanguage();
        const { text, confidence } = await performOCR(previewImage, language);
        
        console.log('OCR completed:', { textLength: text.length, confidence });
        
        // Display extracted text
        if (text && text.trim().length > 0) {
            resultText.textContent = text.trim();
            hideLoading();
            resultContainer.style.display = 'block';
            
            // Show confidence level if it's low
            if (confidence < 70) {
                showSuccess(`Text extracted successfully! (Confidence: ${Math.round(confidence)}% - Consider using a clearer image for better results)`);
            } else {
                showSuccess(`Text extracted successfully! (Confidence: ${Math.round(confidence)}%)`);
            }
        } else {
            hideLoading();
            resultText.textContent = "No text detected in this image.\n\nTips for better results:\n• Use images with clear, readable text\n• Ensure good contrast between text and background\n• Try images with printed text rather than handwritten\n• Make sure the image is not too blurry or rotated";
            resultContainer.style.display = 'block';
            showError('No text found in the image. See tips in the result area.');
        }
        
    } catch (error) {
        console.error('Conversion error:', error);
        hideLoading();
        
        // Provide more specific error messages
        let errorMsg = 'Failed to extract text from image. ';
        if (error.message.includes('Tesseract library not loaded')) {
            errorMsg += 'OCR library failed to load. Please refresh the page and try again.';
        } else if (error.message.includes('Worker')) {
            errorMsg += 'OCR worker initialization failed. Please try with a smaller image or refresh the page.';
        } else {
            errorMsg += 'Please try again with a different image or refresh the page.';
        }
        
        showError(errorMsg);
        
        // Show fallback result with error info for debugging
        resultText.textContent = `Error Details:\n${error.message}\n\nTroubleshooting:\n• Refresh the page and try again\n• Try a different image format (JPG/PNG)\n• Ensure the image contains clear, readable text\n• Check your internet connection`;
        resultContainer.style.display = 'block';
    } finally {
        convertBtn.disabled = false;
        // Reset loading text
        document.querySelector('.loading-text').textContent = 'Processing your image...';
    }
}

// Additional language support function
function getSelectedLanguage() {
    // You can add a language selector to the HTML and get the value here
    // For now, defaulting to English
    return 'eng';
}

// Enhanced OCR function with better error handling
async function performOCR(imageElement, language = 'eng') {
    try {
        console.log('Starting OCR process...');
        
        // Create Tesseract worker
        const worker = await Tesseract.createWorker('eng', 1, {
            logger: m => {
                console.log(m);
                if (m.status === 'recognizing text') {
                    const progress = Math.round(m.progress * 100);
                    document.querySelector('.loading-text').textContent = `Processing your image... ${progress}%`;
                } else if (m.status === 'loading tesseract core') {
                    document.querySelector('.loading-text').textContent = 'Initializing OCR engine...';
                } else if (m.status === 'initializing tesseract') {
                    document.querySelector('.loading-text').textContent = 'Preparing text recognition...';
                } else if (m.status === 'loading language traineddata') {
                    document.querySelector('.loading-text').textContent = 'Loading language data...';
                }
            }
        });

        console.log('Worker created, starting recognition...');
        const { data: { text, confidence } } = await worker.recognize(imageElement);
        console.log('Recognition completed:', { text, confidence });
        
        await worker.terminate();
        console.log('Worker terminated');
        
        return { text, confidence };
    } catch (error) {
        console.error('Detailed OCR error:', error);
        throw new Error(`OCR processing failed: ${error.message}`);
    }
}

function copyToClipboard() {
    const textToCopy = resultText.textContent;
    navigator.clipboard.writeText(textToCopy).then(() => {
        showSuccess('Text copied to clipboard!');
    }).catch(() => {
        // Fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = textToCopy;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showSuccess('Text copied to clipboard!');
    });
}

function clearAll() {
    imageInput.value = '';
    previewContainer.style.display = 'none';
    resultContainer.style.display = 'none';
    convertBtn.disabled = true;
    hideMessages();
    uploadArea.classList.remove('dragover');
}

function showLoading() {
    loadingDiv.style.display = 'block';
}

function hideLoading() {
    loadingDiv.style.display = 'none';
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
    setTimeout(hideMessages, 5000);
}

function showSuccess(message) {
    successMessage.textContent = message;
    successMessage.style.display = 'block';
    setTimeout(hideMessages, 3000);
}

function hideMessages() {
    errorMessage.style.display = 'none';
    successMessage.style.display = 'none';
}