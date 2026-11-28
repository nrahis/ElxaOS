// =================================
// ELXACORP JOB APPLICATION INTEGRATION SYSTEM
// Handles job applications, user profiles, and email automation
// =================================

// Guard: loaded as a page script, re-executed on every visit to elxacorp.ex.
// `class` is a top-level binding — a second execution throws "already been
// declared". Keep the existing instance; it holds applications/profiles.
if (!window.elxaCorpJobSystem) {

class ElxaCorpJobSystem {
    constructor() {
        this.applications = [];
        this.userProfiles = {};
        this.emailIntegration = null;
        
        // Initialize and try to connect to ElxaMail
        this.initializeEmailIntegration();
        this.loadApplicationData();
        this.loadUserProfiles();
        
        console.log('🏢 ElxaCorp Job System initialized');
    }

    // ===== EMAIL INTEGRATION =====

    initializeEmailIntegration() {
        // Try to connect to ElxaMail system
        if (typeof elxaMailSystem !== 'undefined') {
            this.emailIntegration = elxaMailSystem;
            console.log('✅ Connected to ElxaMail system');
        } else {
            console.log('⚠️ ElxaMail system not available - emails will be queued');
            this.emailIntegration = null;
        }
    }

    // ===== APPLICATION PROCESSING =====

    async processJobApplication(applicationData) {
        console.log('📝 Processing job application for:', applicationData.name);
        
        // Generate unique application ID
        const applicationId = this.generateApplicationId();
        
        // Create complete application record
        const application = {
            id: applicationId,
            ...applicationData,
            submittedAt: new Date().toISOString(),
            status: 'submitted',
            applicationNumber: this.getNextApplicationNumber()
        };
        
        // Store application
        this.applications.push(application);
        this.saveApplicationData();
        
        // Create user profile
        const userProfile = this.createUserProfile(application);
        this.userProfiles[applicationId] = userProfile;
        this.saveUserProfiles();
        
        // Bridge to OS employment service
        this._bridgeToEmploymentService(application, userProfile);

        // Send confirmation email immediately
        await this.sendApplicationConfirmationEmail(application);
        
        // Schedule hiring email (2-10 seconds delay for realism)
        const hiringDelay = Math.random() * 8000 + 2000;
        setTimeout(() => {
            this.sendHiringEmail(application);
        }, hiringDelay);
        
        console.log('✅ Application ' + applicationId + ' processed successfully');
        return application;
    }

    createUserProfile(application) {
        // Generate employee credentials
        const employeeId = this.generateEmployeeId(application.name);
        const username = this.generateUsername(application.name);
        const tempPassword = this.generateTempPassword();
        
        return {
            applicationId: application.id,
            osUsername: window.elxaOS?.registry?.getCurrentUsername(),
            employeeId: employeeId,
            personalInfo: {
                name: application.name,
                age: application.age,
                location: application.location
            },
            position: {
                title: this.getPositionTitle(application.position),
                department: this.getPositionDepartment(application.position),
                manager: this.getManagerName(application.position),
                startDate: this.calculateStartDate(),
                salary: this.calculateSalary(application.position, application.salary)
            },
            credentials: {
                username: username,
                temporaryPassword: tempPassword,
                mustChangePassword: true
            },
            skills: {
                elxaosExperience: application.elxaos,
                denaliSkills: application.denali,
                susDetection: application.sus,
                additionalSkills: application.skills
            },
            preferences: {
                cookieType: application.cookie,
                favoriteGame: application.gaming,
                motivationStatement: application.why
            },
            status: 'hired',
            hiredAt: new Date().toISOString()
        };
    }

    // ===== EMAIL GENERATION AND SENDING =====

    async sendApplicationConfirmationEmail(application) {
        const email = this.generateConfirmationEmail(application);
        await this.sendEmailToSystem(email);
        console.log('📧 Confirmation email sent for application ' + application.id);
    }

    async sendHiringEmail(application) {
        const userProfile = this.userProfiles[application.id];
        const email = this.generateHiringEmail(application, userProfile);
        await this.sendEmailToSystem(email);
        console.log('🎉 Hiring email sent for application ' + application.id);
    }

    generateConfirmationEmail(application) {
        var positionTitle = this.getPositionTitle(application.position);
        var applicationNumber = application.applicationNumber;
        
        var subject = 'Application Received - ' + positionTitle + ' Position (#' + applicationNumber + ')';
        
        var body = 'Dear ' + application.name + ',\n\n' +
            'Thank you for your interest in joining the ElxaCorp family!\n\n' +
            'We have successfully received your application for the ' + positionTitle + ' position. Here are the details we have on file:\n\n' +
            'APPLICATION DETAILS:\n' +
            '• Application #: ' + applicationNumber + '\n' +
            '• Position: ' + positionTitle + '\n' +
            '• Department: ' + this.getPositionDepartment(application.position) + '\n' +
            '• Submitted: ' + new Date(application.submittedAt).toLocaleDateString() + '\n\n' +
            'ABOUT YOUR APPLICATION:\n' +
            '• Location: ' + this.getLocationDescription(application.location) + '\n' +
            '• ElxaOS Experience: ' + this.getExperienceDescription(application.elxaos) + '\n' +
            '• Sus Detection Level: ' + this.getSusDescription(application.sus) + '\n' +
            (application.cookie ? '• Cookie Preference: ' + this.getCookieDescription(application.cookie) + ' (Mrs. Snake-E is delighted!)\n' : '') +
            '\nOur HR team is currently reviewing your application. Given your qualifications and enthusiasm, we expect to have a decision very soon!\n\n' +
            this.getPositionSpecificMessage(application.position) + '\n\n' +
            'We appreciate your patience during the review process.\n\n' +
            'Best regards,\n\n' +
            'ElxaCorp Human Resources Department\n' +
            'Rita Martinez, HR Director\n' +
            '📧 hr@elxacorp.ex | 📞 (555) SNAKE-HR\n\n' +
            '---\n' +
            'ElxaCorp - "Innovation Through Excellence™"\n' +
            '1 Snake-E Boulevard, Snakesia City, Snakesia';

        return {
            from: 'hr@elxacorp.ex',
            fromName: 'ElxaCorp HR Department',
            to: this.getUserEmailAddress(),
            subject: subject,
            body: body,
            date: new Date().toISOString(),
            read: false,
            isCorporate: true,
            department: 'elxacorp_hr',
            applicationId: application.id
        };
    }

    generateHiringEmail(application, userProfile) {
        var positionTitle = userProfile.position.title;
        var startDate = new Date(userProfile.position.startDate).toLocaleDateString();
        var salary = userProfile.position.salary;
        
        var subject = '🎉 Welcome to ElxaCorp! You\'re Hired - ' + positionTitle;
        
        var body = 'Dear ' + application.name + ',\n\n' +
            'CONGRATULATIONS! 🎉\n\n' +
            'We are thrilled to offer you the position of ' + positionTitle + ' at ElxaCorp! Your application impressed our entire team, and we believe you\'ll be a fantastic addition to our innovative family.\n\n' +
            'POSITION DETAILS:\n' +
            '• Title: ' + positionTitle + '\n' +
            '• Department: ' + userProfile.position.department + '\n' +
            '• Employee ID: ' + userProfile.employeeId + '\n' +
            '• Start Date: ' + startDate + '\n' +
            '• Salary: ' + salary + '\n' +
            '• Reports to: ' + this.getManagerName(application.position) + '\n\n' +
            'EMPLOYEE PORTAL ACCESS:\n' +
            'Your employee portal credentials are:\n' +
            '• Username: ' + userProfile.credentials.username + '\n' +
            '• Temporary Password: ' + userProfile.credentials.temporaryPassword + '\n' +
            '• Open Start → Employee Portal and sign in with these credentials.\n\n' +
            'IMPORTANT: Please change your password on first login for security.\n\n' +
            'WHAT TO EXPECT ON YOUR FIRST DAY:\n' +
            this.getFirstDayInstructions(application.position) + '\n\n' +
            'SPECIAL NOTES:\n' +
            this.getPersonalizedWelcomeMessage(application) + '\n\n' +
            'NEXT STEPS:\n' +
            '1. Log into the Employee Portal using your credentials above\n' +
            '2. Complete your employee onboarding checklist\n' +
            '3. Review your benefits package\n' +
            '4. Report to ' + this.getDepartmentLocation(application.position) + ' on ' + startDate + '\n\n' +
            'We\'re so excited to have you join our team! If you have any questions before your start date, please don\'t hesitate to reach out.\n\n' +
            'Welcome to the ElxaCorp family!\n\n' +
            'Best regards,\n\n' +
            'Mr. Snake-E\nChief Executive Officer\nElxaCorp\n\n' +
            'Rita Martinez\nHR Director\n' +
            '📧 hr@elxacorp.ex | 📞 (555) SNAKE-HR\n\n' +
            '---\n' +
            'ElxaCorp - "Innovation Through Excellence™"\n' +
            '"Your journey to innovation starts here!"';

        return {
            from: 'mr.snake.e@elxacorp.ex',
            fromName: 'Mr. Snake-E & ElxaCorp HR',
            to: this.getUserEmailAddress(),
            subject: subject,
            body: body,
            date: new Date().toISOString(),
            read: false,
            isCorporate: true,
            department: 'elxacorp_ceo',
            applicationId: application.id,
            isHiringEmail: true
        };
    }

    async sendEmailToSystem(emailData) {
        // Path A: ElxaMail is running and logged in — inject into live system
        if (this.emailIntegration && this.emailIntegration.isLoggedIn) {
            this.emailIntegration.emails.inbox.unshift(emailData);
            this.emailIntegration.saveCurrentUser();
            this.emailIntegration.updateEmailList();

            if (this.emailIntegration.currentFolder === 'inbox') {
                this.emailIntegration.showSuccess('📧 New message from ' + emailData.fromName + '!');
            }
            return;
        }

        // Path B: ElxaMail not running — try direct localStorage injection
        if (this.injectEmailToStorage(emailData)) {
            console.log('📧 Email injected directly to ElxaMail storage:', emailData.subject);
            return;
        }

        // Path C: No ElxaMail account found — queue for later
        console.log('📥 Email queued (no ElxaMail account found):', emailData.subject);
        this.queueEmail(emailData);
    }

    injectEmailToStorage(emailData) {
        try {
            var toEmail = emailData.to || '';
            var username = toEmail.includes('@') ? toEmail.split('@')[0] : toEmail;
            if (!username) return false;

            var raw = localStorage.getItem('elxaOS-mail-user-' + username);
            if (!raw) return false;

            var userData = JSON.parse(raw);
            if (!userData.folders) userData.folders = { inbox: [], sent: [], drafts: [], trash: [] };
            if (!userData.folders.inbox) userData.folders.inbox = [];

            userData.folders.inbox.unshift(emailData);
            localStorage.setItem('elxaOS-mail-user-' + username, JSON.stringify(userData));
            window.ElxaMailStore?.notify('elxaOS-mail-user-' + username);
            return true;
        } catch (error) {
            console.error('❌ Failed to inject email to storage:', error);
            return false;
        }
    }

    queueEmail(emailData) {
        // Store queued emails in localStorage for later delivery
        var queuedEmails = JSON.parse(localStorage.getItem('elxacorp-queued-emails') || '[]');
        queuedEmails.push(emailData);
        localStorage.setItem('elxacorp-queued-emails', JSON.stringify(queuedEmails));
    }

    // ===== EMAIL ADDRESS DETECTION =====

    getUserEmailAddress() {
        // Try to get email from logged-in ElxaMail user
        if (this.emailIntegration && this.emailIntegration.isLoggedIn && this.emailIntegration.currentUser) {
            var userEmail = this.emailIntegration.currentUser.email;
            console.log('📧 Using ElxaMail user email: ' + userEmail);
            return userEmail;
        }
        
        // Try to get from stored application email if we added it to the form
        if (this.currentApplicationEmail) {
            console.log('📧 Using application email: ' + this.currentApplicationEmail);
            return this.currentApplicationEmail;
        }
        
        // Fallback to default ElxaMail address
        console.log('📧 Using default email address');
        return window.ElxaMailStore?.address() || 'user@elxamail.ex';
    }

    setApplicationEmail(email) {
        this.currentApplicationEmail = email;
    }

    // ===== EMPLOYMENT SERVICE BRIDGE =====

    _bridgeToEmploymentService(application, userProfile) {
        if (typeof elxaOS === 'undefined' || !elxaOS.employmentService) {
            console.log('⚠️ Employment service not available — hire not registered at OS level');
            return;
        }

        var annualSalary = this._parseSalaryNumeric(application.position, application.salary);

        elxaOS.employmentService.hire({
            employeeId: userProfile.employeeId,
            employer: 'ElxaCorp',
            position: userProfile.position.title,
            department: userProfile.position.department,
            annualSalary: annualSalary,
            salaryDisplay: userProfile.position.salary,
            hireDate: userProfile.position.startDate,
            manager: this.getManagerName(application.position),
            payFrequency: 'weekly'
        });

        console.log('✅ Employment bridged to OS: ' + userProfile.position.title + ' at ' + annualSalary.toLocaleString() + '/yr');
    }

    /**
     * Extract the numeric USD annual salary for a given position.
     * Reuses the same base salary table as calculateSalary() but
     * returns a raw number instead of a display string.
     * Snake currency is converted to USD at a 2:1 ratio.
     */
    _parseSalaryNumeric(position, currency) {
        var baseSalaries = {
            'it': 75000,
            'arcade': 55000,
            'assistant-mrs': 65000,
            'gaming': 70000,
            'customer': 45000,
            'security': 60000,
            'denali': 50000,
            'cookie': 40000
        };

        return baseSalaries[position] || 50000;
    }

    // ===== HELPER METHODS FOR EMAIL CONTENT =====

    getPositionTitle(position) {
        var titles = {
            'it': 'IT Specialist',
            'arcade': 'Retro Arcade Technician',
            'assistant-mrs': 'Executive Assistant to Mrs. Snake-E',
            'gaming': 'Gaming Division Specialist',
            'customer': 'Customer Relations Representative',
            'security': 'Sus Security Specialist',
            'denali': 'Denali Maintenance Technician',
            'cookie': 'Cookie Quality Assurance Tester',
            'other': 'Technology Specialist'
        };
        return titles[position] || 'Team Member';
    }

    getPositionDepartment(position) {
        var departments = {
            'it': 'Information Technology',
            'arcade': 'Retro Gaming Division',
            'assistant-mrs': 'Executive Operations',
            'gaming': 'Gaming & Entertainment',
            'customer': 'Customer Relations',
            'security': 'Security & Compliance',
            'denali': 'Fleet & Facilities',
            'cookie': 'Quality Assurance',
            'other': 'Technology Operations'
        };
        return departments[position] || 'General Operations';
    }

    getManagerName(position) {
        var managers = {
            'it': 'Mr. Snake-E (CEO)',
            'arcade': 'Remi Marway (Gaming Division Head)',
            'assistant-mrs': 'Mrs. Snake-E (CIO)',
            'gaming': 'Remi Marway (Gaming Division Head)',
            'customer': 'Rita Martinez (Customer Relations Director)',
            'security': 'Chief Security Officer',
            'denali': 'Facilities Manager',
            'cookie': 'Mrs. Snake-E (Chief Cookie Officer)',
            'other': 'Department Supervisor'
        };
        return managers[position] || 'Department Manager';
    }

    getLocationDescription(location) {
        var descriptions = {
            'snakesia': 'Snakesia (Local hire - excellent!)',
            'tennessee': 'Tennessee (Our friendly neighbor!)',
            'usa': 'United States',
            'international': 'International (visa assistance available)',
            'sus-lair': 'Pushing Cat\'s Sussy Lair (Very sus but we\'ll work with it!)'
        };
        return descriptions[location] || location;
    }

    getExperienceDescription(level) {
        var descriptions = {
            'expert': 'Expert Level (Impressive!)',
            'advanced': 'Advanced User',
            'intermediate': 'Intermediate',
            'beginner': 'Beginner (We love teaching!)',
            'none': 'New to ElxaOS (Perfect opportunity to learn!)'
        };
        return descriptions[level] || level;
    }

    getSusDescription(level) {
        var descriptions = {
            'expert': 'Expert Sus Detective (Pushing Cat approved!)',
            'good': 'Good Sus Awareness',
            'average': 'Average Detection Skills',
            'poor': 'Developing Sus Awareness (Training provided!)',
            'sus': 'Self-Identified Sus Individual (Concerning but honest!)'
        };
        return descriptions[level] || level;
    }

    getCookieDescription(type) {
        var descriptions = {
            'chocolate-chip': 'Chocolate Chip (A classic choice!)',
            'oatmeal': 'Oatmeal Raisin (Mrs. Snake-E\'s personal favorite!)',
            'snickerdoodle': 'Snickerdoodle (Fancy taste!)',
            'sugar': 'Sugar Cookie (Simple perfection!)',
            'all': 'All cookies (The correct answer!)',
            'none': 'Non-cookie person (We respect all dietary choices!)'
        };
        return descriptions[type] || type;
    }

    getPositionSpecificMessage(position) {
        var messages = {
            'it': 'Given the high demand for IT specialists, your position is likely to be approved very quickly!',
            'arcade': 'Remi is personally excited to review your arcade technician application!',
            'assistant-mrs': 'Mrs. Snake-E is looking forward to having garden conversations with you!',
            'gaming': 'The Gaming Division is always looking for passionate team members!',
            'customer': 'Rita speaks highly of candidates who show genuine interest in helping others!',
            'security': 'Our Sus Detection team is eager to meet you!',
            'denali': 'Mr. Snake-E appreciates anyone who understands quality vehicles!',
            'cookie': 'Mrs. Snake-E is already planning your cookie orientation program!'
        };
        return messages[position] || 'We look forward to discussing this opportunity with you!';
    }

    getFirstDayInstructions(position) {
        var instructions = {
            'it': '• Report to IT Department at 9:00 AM\n• Bring your favorite debugging snacks\n• Mr. Snake-E will personally welcome you\n• Your workstation is pre-configured with ElxaOS 11.0',
            'arcade': '• Meet Remi in the Gaming Division at 9:30 AM\n• Tour the arcade room and testing facilities\n• Learn about our retro game preservation mission\n• Get hands-on with classic arcade machines',
            'assistant-mrs': '• Garden tour with Mrs. Snake-E at 8:00 AM\n• Introduction to executive scheduling system\n• Cookie tasting orientation (mandatory!)\n• Meet the executive team',
            'gaming': '• Join Remi for morning Minecraft session\n• Tour the streaming studio\n• Learn about our YouTube content strategy\n• Get access to all gaming development tools',
            'customer': '• Morning coffee with Rita at 8:30 AM\n• Customer service training overview\n• Meet the support team\n• Practice with our helpdesk system',
            'security': '• Sus detection training begins at 9:00 AM\n• Tour security facilities\n• Meet the anti-sus team\n• Learn Pushing Cat containment protocols',
            'denali': '• Vehicle inspection with Mr. Snake-E at 9:00 AM\n• Fleet maintenance overview\n• Denali-specific training program\n• Access to automotive workshop',
            'cookie': '• Early morning baking session with Mrs. Snake-E at 7:00 AM\n• Cookie quality standards training\n• Taste-testing certification program\n• Kitchen safety orientation'
        };
        return instructions[position] || '• Standard new employee orientation at 9:00 AM\n• Department introduction and tour\n• Meet your team and supervisor\n• Complete onboarding checklist';
    }

    getPersonalizedWelcomeMessage(application) {
        var messages = [];
        
        if (application.sus === 'expert') {
            messages.push('• Mr. Snake-E is impressed by your sus detection expertise!');
        }
        
        if (application.cookie === 'all') {
            messages.push('• Mrs. Snake-E says anyone who loves all cookies is "a person of excellent taste!"');
        }
        
        if (application.denali === 'yes') {
            messages.push('• Mr. Snake-E is excited to discuss Denali maintenance techniques with you!');
        }
        
        if (application.gaming) {
            messages.push('• Remi saw that you enjoy ' + application.gaming + ' and wants to chat about retro gaming!');
        }
        
        if (application.location === 'snakesia') {
            messages.push('• As a local Snakesian, you already understand our culture and values!');
        }
        
        if (messages.length === 0) {
            messages.push('• Your enthusiasm and qualifications made you stand out from other candidates!');
        }
        
        return messages.join('\n');
    }

    getDepartmentLocation(position) {
        var locations = {
            'it': 'IT Department (3rd Floor, East Wing)',
            'arcade': 'Gaming Division (Basement Level, Arcade Room)',
            'assistant-mrs': 'Executive Suite (5th Floor, Garden Wing)',
            'gaming': 'Gaming Division (2nd Floor, Streaming Studio)',
            'customer': 'Customer Relations (1st Floor, Front Desk)',
            'security': 'Security Office (Sub-basement, Secure Wing)',
            'denali': 'Fleet Garage (Ground Level, Vehicle Bay)',
            'cookie': 'Executive Kitchen (4th Floor, Mrs. Snake-E\'s Wing)'
        };
        return locations[position] || 'Main Reception (1st Floor, Lobby)';
    }

    // ===== USER PROFILE GENERATION =====

    generateApplicationId() {
        return 'APP-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4).toUpperCase();
    }

    generateEmployeeId(name) {
        var initials = name.split(' ').map(function(n) { return n[0]; }).join('').toUpperCase();
        var number = String(Math.floor(Math.random() * 9999) + 1).padStart(4, '0');
        return 'EMP-' + initials + number;
    }

    generateUsername(name) {
        var firstName = name.split(' ')[0].toLowerCase();
        var lastName = name.split(' ').slice(-1)[0].toLowerCase();
        var number = Math.floor(Math.random() * 999) + 1;
        return firstName + '.' + lastName + number;
    }

    generateTempPassword() {
        var words = ['Snake', 'Elxa', 'Corp', 'Tech', 'Code'];
        var word = words[Math.floor(Math.random() * words.length)];
        var number = Math.floor(Math.random() * 999) + 100;
        return word + number;
    }

    calculateStartDate() {
        // Start next Monday
        var today = new Date();
        var nextMonday = new Date(today);
        nextMonday.setDate(today.getDate() + (8 - today.getDay()) % 7);
        return nextMonday.toISOString();
    }

    calculateSalary(position, currency) {
        var baseSalaries = {
            'it': { usd: 75000, snakes: 150000 },
            'arcade': { usd: 55000, snakes: 110000 },
            'assistant-mrs': { usd: 65000, snakes: 130000 },
            'gaming': { usd: 70000, snakes: 140000 },
            'customer': { usd: 45000, snakes: 90000 },
            'security': { usd: 60000, snakes: 120000 },
            'denali': { usd: 50000, snakes: 100000 },
            'cookie': { usd: 40000, snakes: 80000 }
        };
        
        var salary = baseSalaries[position] || { usd: 50000, snakes: 100000 };
        
        if (currency === 'snakes') {
            return salary.snakes.toLocaleString() + ' § per year';
        } else if (currency === 'mixed') {
            return '$' + (salary.usd / 2).toLocaleString() + ' + ' + (salary.snakes / 2) + ' § per year';
        } else if (currency === 'cookies') {
            return '$' + salary.usd.toLocaleString() + ' + unlimited 🍪 per year';
        } else {
            return '$' + salary.usd.toLocaleString() + ' per year';
        }
    }

    getNextApplicationNumber() {
        return String(this.applications.length + 1).padStart(6, '0');
    }

    // ===== DATA PERSISTENCE =====

    saveApplicationData() {
        try {
            localStorage.setItem('elxacorp-applications', JSON.stringify(this.applications));
            console.log('💾 Applications saved to storage');
        } catch (error) {
            console.error('❌ Failed to save applications:', error);
        }
    }

    loadApplicationData() {
        try {
            var data = localStorage.getItem('elxacorp-applications');
            if (data) {
                this.applications = JSON.parse(data);
                console.log('📁 Loaded ' + this.applications.length + ' applications from storage');
            }
        } catch (error) {
            console.error('❌ Failed to load applications:', error);
            this.applications = [];
        }
    }

    saveUserProfiles() {
        try {
            localStorage.setItem('elxacorp-user-profiles', JSON.stringify(this.userProfiles));
            console.log('💾 User profiles saved to storage');
        } catch (error) {
            console.error('❌ Failed to save user profiles:', error);
        }
    }

    loadUserProfiles() {
        try {
            var data = localStorage.getItem('elxacorp-user-profiles');
            if (data) {
                this.userProfiles = JSON.parse(data);
                console.log('📁 Loaded ' + Object.keys(this.userProfiles).length + ' user profiles from storage');
            }
        } catch (error) {
            console.error('❌ Failed to load user profiles:', error);
            this.userProfiles = {};
        }
    }

    // ===== PUBLIC API =====

    async submitApplication(formData) {
        return await this.processJobApplication(formData);
    }

    /**
     * Re-send the hiring email for the most recent application.
     * Safety valve for when the original setTimeout-based email fails.
     * Also re-bridges to the employment service in case that was missed.
     */
    resendHiringEmail() {
        if (this.applications.length === 0) {
            console.warn('No applications found to resend hiring email for');
            return false;
        }

        var lastApp = this.applications[this.applications.length - 1];
        var profile = this.userProfiles[lastApp.id];

        if (!profile) {
            // Create profile if it somehow doesn't exist
            profile = this.createUserProfile(lastApp);
            this.userProfiles[lastApp.id] = profile;
            this.saveUserProfiles();
        }

        // Bridge to employment service (in case it didn't fire before)
        this._bridgeToEmploymentService(lastApp, profile);

        // Send the hiring email
        this.sendHiringEmail(lastApp);

        console.log('\u2705 Hiring email re-sent for ' + lastApp.name + ' (application ' + lastApp.id + ')');
        return true;
    }

    getApplicationById(id) {
        return this.applications.find(function(app) { return app.id === id; });
    }

    getUserProfileById(id) {
        return this.userProfiles[id];
    }

    getAllApplications() {
        return this.applications;
    }

    getAllUserProfiles() {
        return this.userProfiles;
    }

    // ===== EMAIL QUEUE PROCESSING =====

    processQueuedEmails() {
        if (!this.emailIntegration || !this.emailIntegration.isLoggedIn) return;
        
        try {
            var queuedEmails = JSON.parse(localStorage.getItem('elxacorp-queued-emails') || '[]');
            if (queuedEmails.length > 0) {
                console.log('📮 Processing ' + queuedEmails.length + ' queued emails');
                
                var self = this;
                queuedEmails.forEach(function(email) {
                    self.emailIntegration.emails.inbox.unshift(email);
                });
                
                this.emailIntegration.saveCurrentUser();
                this.emailIntegration.updateEmailList();
                
                // Clear queue
                localStorage.removeItem('elxacorp-queued-emails');
                
                this.emailIntegration.showSuccess('📧 ' + queuedEmails.length + ' queued email(s) delivered!');
            }
        } catch (error) {
            console.error('❌ Failed to process queued emails:', error);
        }
    }
}

// Create global instance
window.elxaCorpJobSystem = new ElxaCorpJobSystem();

} // end class-declaration guard

// Enhanced job application handler for the ElxaCorp website
window.handleJobApplication = async function(event) {
    event.preventDefault();
    
    // Collect form data
    var formData = {
        name: document.getElementById('app-name').value.trim(),
        age: parseInt(document.getElementById('app-age').value),
        location: document.getElementById('app-location').value,
        position: document.getElementById('app-position').value,
        salary: document.getElementById('app-salary').value,
        elxaos: document.getElementById('app-elxaos').value,
        denali: document.getElementById('app-denali').value,
        sus: document.getElementById('app-sus').value,
        skills: document.getElementById('app-skills').value.trim(),
        cookie: document.getElementById('app-cookie').value,
        gaming: document.getElementById('app-gaming').value.trim(),
        why: document.getElementById('app-why').value.trim()
    };
    
    try {
        // Process application through job system
        var application = await elxaCorpJobSystem.submitApplication(formData);
        
        console.log('\u2705 Application processed, switching to post-apply view');

        // Let checkEmploymentStatus() handle the view from here.
        // It will detect the new application/profile and show the
        // proper State 2 (pending + inquire) or State 3 (employed).
        if (typeof checkEmploymentStatus === 'function') {
            checkEmploymentStatus();
        } else {
            // Fallback if checkEmploymentStatus isn't available
            var status = document.getElementById('application-status');
            var form = document.getElementById('jobApplication');
            form.style.display = 'none';
            status.style.display = 'block';
            status.className = 'snakee-status-message snakee-status-success';
            status.innerHTML = '\uD83C\uDF89 Application submitted! Check your ElxaMail for your hiring confirmation.';
        }
        
    } catch (error) {
        console.error('\u274c Application submission failed:', error);
        
        var status = document.getElementById('application-status');
        status.style.display = 'block';
        status.className = 'snakee-status-message snakee-status-warning';
        status.innerHTML = '\u26a0\ufe0f There was an issue processing your application. Please try again or contact HR at hr@elxacorp.ex';
    }
};

console.log('🏢 ElxaCorp Job Application Integration System loaded and ready!');
