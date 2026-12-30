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

