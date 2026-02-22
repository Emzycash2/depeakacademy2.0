// DOM Elements
        const form = document.getElementById('studentRegistrationForm');
        const submitBtn = document.getElementById('submitBtn');
        const clearBtn = document.getElementById('clearForm');
        const previewBtn = document.getElementById('previewBtn');
        const viewStudentsBtn = document.getElementById('viewStudents');
        const refreshBtn = document.getElementById('refreshBtn');
        const loadingIndicator = document.getElementById('loadingIndicator');
        const successModal = document.getElementById('successModal');
        const previewModal = document.getElementById('previewModal');
        const closeModalBtn = document.getElementById('closeModal');
        const closePreviewBtn = document.getElementById('closePreview');
        const submitFromPreviewBtn = document.getElementById('submitFromPreview');
        const printBtn = document.getElementById('printBtn');
        const recentStudentsTable = document.getElementById('recentStudents');
        const generatedStudentId = document.getElementById('generatedStudentId');
        const registrationsNotice = document.getElementById('registrationsNotice');

        // State Management
        let formData = {};
        let allowRegistrations = true;
        let appSettings = {};
        const storageMode = location.protocol === 'file:' ? 'local' : 'remote';
        const STORAGE_KEYS = {
            settings: 'depeak_settings',
            students: 'depeak_students',
            meta: 'depeak_meta'
        };

        function getApiBase() {
            if (window.location.port === '5501') {
                return 'http://127.0.0.1:3000/api';
            }
            const marker = '/admin/';
            const idx = window.location.pathname.indexOf(marker);
            const prefix = idx >= 0 ? window.location.pathname.slice(0, idx) : '';
            return `${prefix}/api`;
        }

        function apiUrl(path) {
            return `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`;
        }

        function readStorage(key, fallback) {
            try {
                const raw = localStorage.getItem(key);
                return raw ? JSON.parse(raw) : fallback;
            } catch (error) {
                return fallback;
            }
        }

        function writeStorage(key, value) {
            localStorage.setItem(key, JSON.stringify(value));
        }

        function showNotice(message) {
            if (!registrationsNotice) return;
            if (message) {
                registrationsNotice.textContent = message;
                registrationsNotice.style.display = 'block';
            } else {
                registrationsNotice.style.display = 'none';
            }
        }

        function localSettingsDefaults() {
            return {
                schoolName: 'Depeak Academy',
                shortName: '',
                phone: '',
                email: '',
                website: '',
                address: '',
                academicYear: '',
                term: 'First Term',
                currency: 'NGN',
                admissionFee: '',
                idPrefix: 'STU',
                idPadding: 4,
                allowRegistrations: true,
                enableEmail: false,
                enableSms: false,
                notes: ''
            };
        }

        function getLocalSettings() {
            return { ...localSettingsDefaults(), ...(readStorage(STORAGE_KEYS.settings, {}) || {}) };
        }

        function getLocalStudents() {
            return readStorage(STORAGE_KEYS.students, []);
        }

        function setLocalStudents(list) {
            writeStorage(STORAGE_KEYS.students, list);
        }

        function getLocalMeta() {
            return { studentCounter: 1000, idPrefix: 'STU', idPadding: 4, ...(readStorage(STORAGE_KEYS.meta, {}) || {}) };
        }

        function setLocalMeta(meta) {
            writeStorage(STORAGE_KEYS.meta, meta);
        }

        function buildFullName(student) {
            return `${student.firstName || ''} ${student.middleName || ''} ${student.lastName || ''}`.replace(/\s+/g, ' ').trim();
        }

        // Initialize
        document.addEventListener('DOMContentLoaded', function() {
            // Set today's date as default for signature date
            const today = new Date().toISOString().split('T')[0];
            document.getElementById('signatureDate').value = today;
            
            // Load settings and recent registrations
            loadSettings();
            loadRecentRegistrations();
            
            // Set minimum date for date of birth (at least 3 years old)
            const minDate = new Date();
            minDate.setFullYear(minDate.getFullYear() - 3);
            document.getElementById('dateOfBirth').max = minDate.toISOString().split('T')[0];
            
            // Set minimum date for signature date (today)
            document.getElementById('signatureDate').min = today;
        });

        async function loadSettings() {
            const notices = [];
            try {
                if (storageMode === 'remote') {
                    const response = await fetch(apiUrl('/settings'));
                    if (!response.ok) throw new Error('Failed to load settings');
                    const settings = await response.json();
                    appSettings = settings || {};
                    allowRegistrations = settings.allowRegistrations !== false;
                } else {
                    appSettings = getLocalSettings();
                    allowRegistrations = appSettings.allowRegistrations !== false;
                    notices.push('Offline mode: using local browser storage.');
                }
                if (!allowRegistrations) {
                    notices.push('Registrations are currently disabled in settings.');
                    submitBtn.disabled = true;
                    previewBtn.disabled = true;
                } else {
                    submitBtn.disabled = false;
                    previewBtn.disabled = false;
                }
                showNotice(notices.join(' '));
            } catch (error) {
                appSettings = getLocalSettings();
                allowRegistrations = appSettings.allowRegistrations !== false;
                notices.push('Server not reachable. Using local browser storage.');
                if (!allowRegistrations) {
                    notices.push('Registrations are currently disabled in settings.');
                    submitBtn.disabled = true;
                    previewBtn.disabled = true;
                } else {
                    submitBtn.disabled = false;
                    previewBtn.disabled = false;
                }
                showNotice(notices.join(' '));
            }
        }

        // Form Validation
        function validateForm() {
            let isValid = true;
            
            // Clear all errors first
            clearAllErrors();
            
            // Required fields validation
            const requiredFields = [
                'firstName', 'middleName', 'lastName', 'contactAddress', 'dateOfBirth',
                'stateOfOrigin', 'sex', 'telNo', 'religion', 'previousSchool',
                'emailAddress', 'nextOfKin', 'nextOfKinPhone', 'class', 'parentSignature'
            ];
            
            requiredFields.forEach(fieldId => {
                const field = document.getElementById(fieldId);
                if (!field.value.trim()) {
                    showError(`${fieldId}Error`, 'This field is required');
                    field.classList.add('error');
                    isValid = false;
                }
            });
            
            // Email validation
            const email = document.getElementById('emailAddress').value.trim();
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (email && !emailRegex.test(email)) {
                showError('emailAddressError', 'Please enter a valid email address');
                isValid = false;
            }
            
            // Phone validation (basic)
            const phone = document.getElementById('telNo').value.trim();
            const phoneRegex = /^[0-9+\-\s]{10,}$/;
            if (phone && !phoneRegex.test(phone.replace(/\s/g, ''))) {
                showError('telNoError', 'Please enter a valid phone number');
                isValid = false;
            }
            
            // Next of kin phone validation
            const nextOfKinPhone = document.getElementById('nextOfKinPhone').value.trim();
            if (nextOfKinPhone && !phoneRegex.test(nextOfKinPhone.replace(/\s/g, ''))) {
                showError('nextOfKinPhoneError', 'Please enter a valid phone number');
                isValid = false;
            }
            
            // Date of birth validation (must be at least 3 years old)
            const dob = document.getElementById('dateOfBirth').value;
            if (dob) {
                const birthDate = new Date(dob);
                const today = new Date();
                const age = today.getFullYear() - birthDate.getFullYear();
                if (age < 3) {
                    showError('dateOfBirthError', 'Student must be at least 3 years old');
                    isValid = false;
                }
            }
            
            return isValid;
        }

        function showError(elementId, message) {
            const element = document.getElementById(elementId);
            if (element) {
                element.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${message}`;
            }
        }

        function clearError(elementId) {
            const element = document.getElementById(elementId);
            if (element) {
                element.innerHTML = '';
            }
        }

        function clearAllErrors() {
            const errorElements = document.querySelectorAll('.error-message');
            errorElements.forEach(element => {
                element.innerHTML = '';
            });
            
            // Remove error classes from all inputs
            const inputs = document.querySelectorAll('.form-control');
            inputs.forEach(input => input.classList.remove('error'));
        }

        // Collect Form Data
        function collectFormData() {
            formData = {
                // Personal Information
                firstName: document.getElementById('firstName').value.trim(),
                middleName: document.getElementById('middleName').value.trim(),
                lastName: document.getElementById('lastName').value.trim(),
                contactAddress: document.getElementById('contactAddress').value.trim(),
                dateOfBirth: document.getElementById('dateOfBirth').value,
                stateOfOrigin: document.getElementById('stateOfOrigin').value.trim(),
                sex: document.getElementById('sex').value,
                
                // Contact Information
                telNo: document.getElementById('telNo').value.trim(),
                religion: document.getElementById('religion').value,
                previousSchool: document.getElementById('previousSchool').value.trim(),
                emailAddress: document.getElementById('emailAddress').value.trim(),
                
                // Next of Kin
                nextOfKin: document.getElementById('nextOfKin').value.trim(),
                nextOfKinPhone: document.getElementById('nextOfKinPhone').value.trim(),
                
                // Academic & Health
                class: document.getElementById('class').value,
                healthCondition: document.getElementById('healthCondition').value.trim() || 'None',
                parentSignature: document.getElementById('parentSignature').value.trim(),
                signatureDate: document.getElementById('signatureDate').value,
                
                // Metadata
                registrationDate: new Date().toISOString(),
                status: 'Active'
            };
            
            return formData;
        }

        // Form Submission
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            if (!allowRegistrations) {
                alert('Registrations are currently disabled in settings.');
                return;
            }

            if (!validateForm()) {
                return;
            }
            
            // Collect form data
            const studentData = collectFormData();
            
            // Show loading indicator
            loadingIndicator.classList.add('show');
            submitBtn.disabled = true;
            
            try {
                // Simulate API call (replace with your actual API endpoint)
                const savedStudent = await submitToDatabase(studentData);
                
                // Show success modal
                generatedStudentId.textContent = savedStudent.admissionNo || savedStudent.studentId;
                formData = savedStudent;
                successModal.classList.add('show');
                                
                // Update recent registrations
                loadRecentRegistrations();
                
            } catch (error) {
                console.error('Error submitting form:', error);
                alert(error.message || 'There was an error registering the student. Please try again.');
            } finally {
                loadingIndicator.classList.remove('show');
                submitBtn.disabled = false;
            }
        });

        // Simulate database submission
        async function submitToDatabase(studentData) {
            if (storageMode === 'local') {
                return saveStudentLocal(studentData);
            }

            try {
                const response = await fetch(apiUrl('/students'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(studentData)
                });
                
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    const message = errorData.error || 'Failed to register student';
                    throw new Error(message);
                }
                
                return response.json();
            } catch (error) {
                const saved = saveStudentLocal(studentData);
                showNotice('Server not reachable. Using local browser storage.');
                return saved;
            }
        }

        function generateAdmissionNoLocal(existingStudents) {
            const existing = new Set(existingStudents.map((s) => s.admissionNo).filter(Boolean));
            for (let i = 0; i < 50; i += 1) {
                const code = `PAK${String(Math.floor(1000 + Math.random() * 9000))}`;
                if (!existing.has(code)) return code;
            }
            return `PAK${String(Date.now()).slice(-4)}`;
        }

        function saveStudentLocal(studentData) {
            const meta = getLocalMeta();
            const year = new Date().getFullYear();
            const next = Number(meta.studentCounter || 1000) + 1;
            meta.studentCounter = next;

            const settings = getLocalSettings();
            const idPrefix = (settings.idPrefix || meta.idPrefix || 'STU').trim() || 'STU';
            const idPadding = Number(settings.idPadding || meta.idPadding || 4);

            const studentId = `${idPrefix}-${year}-${String(next).padStart(idPadding, '0')}`;
            const registrationDate = new Date().toISOString();

            const students = getLocalStudents();
            const admissionNo = generateAdmissionNoLocal(students);

            const student = {
                ...studentData,
                studentId,
                admissionNo,
                registrationDate,
                status: studentData.status || 'Active'
            };

            students.push(student);
            setLocalStudents(students);
            setLocalMeta(meta);
            return student;
        }

        async function loadRecentRegistrations() {
            const tbody = recentStudentsTable;
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 2rem; color: var(--gray);">
                        <i class="fas fa-spinner fa-spin" style="font-size: 1.5rem; margin-bottom: 0.5rem; display: block;"></i>
                        Loading recent registrations...
                    </td>
                </tr>
            `;
            
            try {
                let students = [];
                if (storageMode === 'remote') {
                    const response = await fetch(apiUrl('/students?limit=10'));
                    if (!response.ok) throw new Error('Failed to load students');
                    students = await response.json();
                } else {
                    students = getLocalStudents()
                        .sort((a, b) => (b.registrationDate || '').localeCompare(a.registrationDate || ''))
                        .slice(0, 10);
                }
                
                if (students.length === 0) {
                    tbody.innerHTML = `
                        <tr>
                            <td colspan="5" style="text-align: center; padding: 2rem; color: var(--gray);">
                                <i class="fas fa-user-graduate" style="font-size: 2rem; margin-bottom: 1rem; display: block;"></i>
                                <p>No recent registrations to display</p>
                            </td>
                        </tr>
                    `;
                    return;
                }
                
                let html = '';
                students.forEach(student => {
                    const regDate = new Date(student.registrationDate).toLocaleDateString();
                    const fullName = `${student.firstName} ${student.middleName} ${student.lastName}`.replace(/\s+/g, ' ').trim();
                    html += `
                        <tr>
                            <td><strong>${student.studentId}</strong></td>
                            <td>${fullName}</td>
                            <td>${student.class}</td>
                            <td>${regDate}</td>
                            <td><span class="status-badge status-${(student.status || 'active').toLowerCase()}">${student.status || 'Active'}</span></td>
                        </tr>
                    `;
                });
                
                tbody.innerHTML = html;
            } catch (error) {
                const fallback = getLocalStudents()
                    .sort((a, b) => (b.registrationDate || '').localeCompare(a.registrationDate || ''))
                    .slice(0, 10);

                if (fallback.length) {
                    const html = fallback
                        .map((student) => {
                            const regDate = new Date(student.registrationDate).toLocaleDateString();
                            const fullName = `${student.firstName} ${student.middleName} ${student.lastName}`.replace(/\s+/g, ' ').trim();
                            return `
                                <tr>
                                    <td><strong>${student.studentId}</strong></td>
                                    <td>${fullName}</td>
                                    <td>${student.class}</td>
                                    <td>${regDate}</td>
                                    <td><span class="status-badge status-${(student.status || 'active').toLowerCase()}">${student.status || 'Active'}</span></td>
                                </tr>
                            `;
                        })
                        .join('');
                    tbody.innerHTML = html;
                    showNotice('Server not reachable. Showing local browser data.');
                    return;
                }
                tbody.innerHTML = `
                    <tr>
                        <td colspan="5" style="text-align: center; padding: 2rem; color: var(--danger);">
                            Unable to load recent registrations.
                        </td>
                    </tr>
                `;
            }
        }

        // Preview Functionality
        previewBtn.addEventListener('click', () => {
            if (!validateForm()) {
                return;
            }
            
            const studentData = collectFormData();
            showPreview(studentData);
        });

        function showPreview(studentData) {
            const previewContent = document.getElementById('previewContent');
            
            // Format date
            const dob = new Date(studentData.dateOfBirth).toLocaleDateString();
            const regDate = new Date(studentData.registrationDate).toLocaleDateString();
            
            previewContent.innerHTML = `
                <div class="form-grid" style="grid-template-columns: 1fr 1fr; gap: 1rem;">
                    <div><strong>Admission No:</strong> ${studentData.admissionNo || 'Will be generated'}</div>
                    <div><strong>Student ID:</strong> ${studentData.studentId || 'Will be generated'}</div>
                    <div><strong>Full Name:</strong> ${buildFullName(studentData)}</div>
                    <div><strong>Date of Birth:</strong> ${dob}</div>
                    <div><strong>Gender:</strong> ${studentData.sex}</div>
                    <div><strong>State of Origin:</strong> ${studentData.stateOfOrigin}</div>
                    <div><strong>Religion:</strong> ${studentData.religion}</div>
                    <div><strong>Class:</strong> ${studentData.class}</div>
                    <div><strong>Phone:</strong> ${studentData.telNo}</div>
                    <div><strong>Email:</strong> ${studentData.emailAddress}</div>
                    <div><strong>Previous School:</strong> ${studentData.previousSchool}</div>
                    <div><strong>Next of Kin:</strong> ${studentData.nextOfKin}</div>
                    <div><strong>Next of Kin Phone:</strong> ${studentData.nextOfKinPhone}</div>
                    <div class="full-width"><strong>Contact Address:</strong> ${studentData.contactAddress}</div>
                    <div class="full-width"><strong>Health Condition:</strong> ${studentData.healthCondition}</div>
                    <div><strong>Parent Signature:</strong> ${studentData.parentSignature}</div>
                    <div><strong>Signature Date:</strong> ${studentData.signatureDate}</div>
                    <div class="full-width"><strong>Registration Date:</strong> ${regDate}</div>
                </div>
            `;
            
            previewModal.classList.add('show');
        }

        // Event Listeners
        clearBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to clear the form? All entered data will be lost.')) {
                form.reset();
                clearAllErrors();
                
                // Reset date fields
                const today = new Date().toISOString().split('T')[0];
                document.getElementById('signatureDate').value = today;
            }
        });

        closeModalBtn.addEventListener('click', () => {
            successModal.classList.remove('show');
            form.reset();
            
            // Reset date fields
            const today = new Date().toISOString().split('T')[0];
            document.getElementById('signatureDate').value = today;
        });

        closePreviewBtn.addEventListener('click', () => {
            previewModal.classList.remove('show');
        });

        submitFromPreviewBtn.addEventListener('click', () => {
            previewModal.classList.remove('show');
            form.dispatchEvent(new Event('submit'));
        });

        printBtn.addEventListener('click', () => {
            // Generate printable admission letter
            generateAdmissionLetter();
        });

        function adminPagePath(page) {
            return window.location.pathname.endsWith('.php') ? `${page}.php` : `${page}.html`;
        }

        viewStudentsBtn.addEventListener('click', () => {
            window.location.href = adminPagePath('students');
        });

        refreshBtn.addEventListener('click', () => {
            loadRecentRegistrations();
        });

        // Generate Admission Letter
        function generateAdmissionLetter() {
            const studentData = formData;
            const schoolName = appSettings.schoolName || 'Depeak Academy';
            const schoolAddress = appSettings.address || studentData.contactAddress || '';
            const schoolPhone = appSettings.phone || '+234 812 345 6789';
            const schoolEmail = appSettings.email || 'admissions@depeakacademy.com.ng';
            const schoolWebsite = appSettings.website || 'www.depeakacademy.com.ng';
            
            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Admission Letter - ${buildFullName(studentData)}</title>
                    <style>
                        body { font-family: Arial, sans-serif; line-height: 1.6; padding: 2rem; }
                        .header { text-align: center; margin-bottom: 2rem; }
                        .header h1 { color: #2563eb; }
                        .content { margin: 2rem 0; }
                        .signature-area { margin-top: 3rem; }
                        .footer { margin-top: 3rem; font-size: 0.9rem; color: #666; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <h1>${schoolName.toUpperCase()}</h1>
                        <p>Official Admission Letter</p>
                    </div>
                    
                    <div class="content">
                        <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
                        <p><strong>Admission Number:</strong> ${studentData.admissionNo || studentData.studentId}</p>
                        
                        <p>Dear ${buildFullName(studentData)},</p>
                        
                        <p>We are pleased to inform you that you have been successfully admitted to ${schoolName} for the ${studentData.class} class.</p>
                        
                        <p><strong>Admission Details:</strong></p>
                        <ul>
                            <li><strong>Student Name:</strong> ${buildFullName(studentData)}</li>
                            <li><strong>Date of Birth:</strong> ${new Date(studentData.dateOfBirth).toLocaleDateString()}</li>
                            <li><strong>Class Admitted:</strong> ${studentData.class}</li>
                            <li><strong>Admission Date:</strong> ${new Date(studentData.registrationDate).toLocaleDateString()}</li>
                        </ul>
                        
                        <p>Please report to the school administration office on the first day of resumption with this letter and all required documents.</p>
                    </div>
                    
                    <div class="signature-area">
                        <p>_________________________</p>
                        <p><strong>School Administrator</strong></p>
                        <p>${schoolName}</p>
                    </div>
                    
                    <div class="footer">
                        <p>${schoolName} | ${schoolAddress} | Tel: ${schoolPhone}</p>
                        <p>Email: ${schoolEmail} | Website: ${schoolWebsite}</p>
                    </div>
                </body>
                </html>
            `);
            printWindow.document.close();
            printWindow.print();
        }

        // Input Formatting
        document.getElementById('telNo').addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 3 && value.length <= 6) {
                value = value.replace(/(\d{3})(\d+)/, '$1-$2');
            } else if (value.length > 6) {
                value = value.replace(/(\d{3})(\d{3})(\d+)/, '$1-$2-$3');
            }
            e.target.value = value;
        });

        document.getElementById('nextOfKinPhone').addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 3 && value.length <= 6) {
                value = value.replace(/(\d{3})(\d+)/, '$1-$2');
            } else if (value.length > 6) {
                value = value.replace(/(\d{3})(\d{3})(\d+)/, '$1-$2-$3');
            }
            e.target.value = value;
        });

        // Auto-capitalize names
        document.getElementById('firstName').addEventListener('blur', function(e) {
            e.target.value = e.target.value.split(' ').map(word => 
                word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
            ).join(' ');
        });

        document.getElementById('middleName').addEventListener('blur', function(e) {
            e.target.value = e.target.value.split(' ').map(word => 
                word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
            ).join(' ');
        });

        document.getElementById('lastName').addEventListener('blur', function(e) {
            e.target.value = e.target.value.split(' ').map(word => 
                word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
            ).join(' ');
        });

        // Auto-format state of origin
        document.getElementById('stateOfOrigin').addEventListener('blur', function(e) {
            e.target.value = e.target.value.charAt(0).toUpperCase() + e.target.value.slice(1).toLowerCase();
        });
