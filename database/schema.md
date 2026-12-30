# \# EduTrack Hub Database Schema

# 

# \## 1. Collection: users

# 

# Menyimpan informasi akun pengguna EduTrack Hub.

# 

# | Field | Data Type | Description |

# |---|---|---|

# | \_id | ObjectId | Unique user identifier |

# | name | String | User's full name |

# | email | String | User's email address |

# | password\_hash | String | Hashed user password |

# | student\_id | String | Student identification number |

# | program\_study | String | Study program |

# | avatar | String / Null | Profile picture |

# | is\_active | Boolean | Account active status |

# | role | String | User role |

# | created\_at | Date | Account creation date |

# | updated\_at | Date | Last update date |

# 

# \## 2. Collection: courses

# 

# Menyimpan informasi mata kuliah yang digunakan dalam EduTrack Hub.

# 

# | Field | Data Type | Description |

# |---|---|---|

# | \_id | ObjectId | Unique course identifier |

# | owner\_id | ObjectId | ID of the course owner |

# | course\_code | String | Course code |

# | course\_name | String | Course name |

# | lecturer | String | Lecturer name |

# | semester | String | Academic semester |

# | academic\_year | String | Academic year |

# | credits | Integer | Number of credits |

# | created\_at | Date | Creation date |

# | updated\_at | Date | Last update date |



\## 3. Collection: projects



Menyimpan informasi proyek yang dibuat dalam EduTrack Hub.



| Field | Data Type | Description |

|---|---|---|

| \_id | ObjectId | Unique project identifier |

| course\_id | ObjectId | Related course ID |

| name | String | Project name |

| description | String | Project description |

| leader\_id | ObjectId | Project leader ID |

| created\_by | ObjectId | User who created the project |

| deadline | Date | Project deadline |

| status | String | Project status |

| created\_at | Date | Creation date |

| updated\_at | Date | Last update date |





\## 4. Collection: project\_members



Menyimpan data keanggotaan pengguna dalam proyek.



| Field | Data Type | Description |

|---|---|---|

| \_id | ObjectId | Unique membership identifier |

| project\_id | ObjectId | Related project ID |

| user\_id | ObjectId | Related user ID |

| role | String | Member role in the project |

| joined\_at | Date | Date the user joined |

| status | String | Membership status |



\## 5. Collection: tasks



Menyimpan informasi tugas individu maupun tugas kelompok.



| Field | Data Type | Description |

|---|---|---|

| \_id | ObjectId | Unique task identifier |

| task\_type | String | Type of task |

| title | String | Task title |

| description | String | Task description |

| owner\_id | ObjectId / Null | Task owner ID |

| course\_id | ObjectId | Related course ID |

| project\_id | ObjectId / Null | Related project ID |

| parent\_task\_id | ObjectId / Null | Parent task ID |

| created\_by | ObjectId | User who created the task |

| assigned\_to | ObjectId / Null | Assigned user ID |

| status | String | Task status |

| priority | String | Task priority |

| deadline | Date | Task deadline |

| attachments | Array | Task attachments |

| created\_at | Date | Creation date |

| updated\_at | Date | Last update date |



\## 6. Collection: submissions



Menyimpan data pengumpulan jawaban tugas oleh pengguna.



| Field | Data Type | Description |

|---|---|---|

| \_id | ObjectId | Unique submission identifier |

| task\_id | ObjectId | Related task ID |

| submitted\_by | ObjectId | User who submitted the task |

| answer\_text | String | Text answer |

| files | Array | Submitted answer files |

| version | Integer | Submission version |

| status | String | Submission status |

| submitted\_at | Date | Submission date |

| deleted\_at | Date / Null | Deletion date |

| created\_at | Date | Creation date |

| updated\_at | Date | Last update date |



\## 7. Collection: comments



Menyimpan komentar pengguna pada tugas atau proyek.



| Field | Data Type | Description |

|---|---|---|

| \_id | ObjectId | Unique comment identifier |

| task\_id | ObjectId | Related task ID |

| project\_id | ObjectId | Related project ID |

| user\_id | ObjectId | User who created the comment |

| content | String | Comment content |

| parent\_comment\_id | ObjectId / Null | Parent comment ID |

| created\_at | Date | Creation date |

| updated\_at | Date | Last update date |



\## 8. Collection: notifications



Menyimpan notifikasi untuk pengguna EduTrack Hub.



| Field | Data Type | Description |

|---|---|---|

| \_id | ObjectId | Unique notification identifier |

| user\_id | ObjectId | Notification recipient ID |

| type | String | Notification type |

| title | String | Notification title |

| message | String | Notification message |

| related\_task\_id | ObjectId | Related task ID |

| related\_project\_id | ObjectId | Related project ID |

| related\_submission\_id | ObjectId | Related submission ID |

| is\_read | Boolean | Read status |

| created\_at | Date | Creation date |



\## 9. Collection: approval\_requests



Menyimpan permintaan persetujuan tugas atau pengumpulan tugas.



| Field | Data Type | Description |

|---|---|---|

| \_id | ObjectId | Unique approval request identifier |

| task\_id | ObjectId | Related task ID |

| submission\_id | ObjectId | Related submission ID |

| project\_id | ObjectId | Related project ID |

| requested\_by | ObjectId | User who requested approval |

| reviewed\_by | ObjectId | User who reviewed the request |

| status | String | Approval status |

| request\_note | String | Request note |

| review\_note | String | Review note |

| requested\_at | Date | Request date |

| reviewed\_at | Date | Review date |









