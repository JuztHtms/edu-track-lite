
# EduTrack Hub Database Schema

## 1. Collection: users

Menyimpan informasi akun pengguna EduTrack Hub.

| Field | Data Type | Description |
|---|---|---|
| _id | ObjectId | Unique user identifier |
| name | String | User's full name |
| email | String | User's email address |
| password_hash | String | Hashed user password |
| student_id | String | Student identification number |
| program_study | String | Study program |
| avatar | String / Null | Profile picture |
| is_active | Boolean | Account active status |
| role | String | User role |
| created_at | Date | Account creation date |
| updated_at | Date | Last update date |
