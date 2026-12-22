# CivicShield AI — Database Schema (MongoDB / Mongoose)

## Collections & Key Fields

### `users`
- `name`, `email` (unique, indexed), `passwordHash` (`select: false`)
- `role`: `'citizen' | 'volunteer' | 'admin'`
- `phone`, `profileImage`
- `location`: `{ address, city, serviceArea, coordinates: GeoJSON Point }`
- `skills`: `[String]`
- `availability`: `'available' | 'busy' | 'offline'`
- `isDemo`: `Boolean`, `isActive`: `Boolean`
- Timestamps: `createdAt`, `updatedAt`

### `incidents`
- `reportId` (unique, e.g. `CS-261222-A1B2` or `CS-DEMO-1001`)
- `title`, `description`, `language` (`'en' | 'hi' | 'mixed' | 'unknown'`), `category`
- `coordinates`: GeoJSON Point (`[longitude, latitude]`, **sparse `2dsphere` index**)
- `coordinateSource`: `'gps' | 'map_picker' | 'none'`
- `address`, `contactDetails`, `imageUrls`: `[String]`
- `severity`: `'Critical' | 'High' | 'Medium' | 'Low'`
- `severitySource`: `'ai_preliminary' | 'admin_verified'`
- `aiAnalysis`: `{ category, severity, confidence, summary, translatedSummary, detectedLanguage, assistanceRequired[], keywords[], requiresHumanVerification, provider, model, analyzedAt, disclaimer }`
- `aiConfidence`, `aiSummary`
- `verificationStatus`: `'Pending' | 'Verified' | 'Rejected'`
- `rejectionReason`, `verifiedBy` (ref User), `verifiedAt`
- `incidentStatus`: `'Submitted' | 'Under Review' | 'Verified' | 'Assigned' | 'In Progress' | 'Resolved' | 'Rejected'`
- `adminNotes`: `[{ note, author, authorName, createdAt }]`
- `reportedBy` (ref User), `assignedVolunteers` (`[ref User]`)
- `relatedReports`: `[{ incidentId, reportId, similarityScore, distanceMeters, reason, detectionSource }]`
- `isDemo`: `Boolean`, `demoScenarioTag`: `String`

### `assignments`
- `incidentId` (ref Incident), `volunteerId` (ref User), `assignedBy` (ref User)
- `taskType`, `status` (`'pending' | 'accepted' | 'declined' | 'in_progress' | 'completed'`)
- `notes`, `volunteerNotes`, `safetyWarning`
- `assignedAt`, `respondedAt`, `completedAt`, `isDemo`

### `notifications`
- `recipientId` (ref User, indexed), `title`, `message`, `type`
- `relatedIncidentId`, `relatedReportId`, `read`, `isDemo`, `createdAt`

### `auditlogs`
- `adminId` (ref User), `adminName`, `action`, `incidentId`, `reportId`, `details` (Mixed), `isDemo`, `createdAt`
