export type UserRole = 'student' | 'landlord' | 'admin';

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  university: string;
  student_id_number: string;
  business_name: string;
  status: 'active' | 'suspended';
  created_at: string;
}

export interface PropertyImage {
  id: number;
  property_id: number;
  image_url: string;
  is_primary: number;
  sort_order: number;
}

export interface Amenity {
  id: number;
  name: string;
  category: string;
}

export interface Property {
  id: number;
  landlord_id: number;
  title: string;
  property_type: 'Boarding House' | 'Dormitory' | 'Apartment' | 'Bedspace';
  description: string;
  address: string;
  district: string;
  university_nearby: string;
  distance_meters: number;
  monthly_price: number;
  security_deposit: number;
  lease_terms: string;
  room_capacity: number;
  total_rooms: number;
  available_rooms: number;
  gender_preference: 'Any' | 'Male Only' | 'Female Only';
  curfew_policy: string;
  latitude: number;
  longitude: number;
  approval_status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string;
  is_featured: number;
  created_at: string;
  updated_at: string;
  landlord_name?: string;
  landlord_business?: string;
  landlord_phone?: string;
  landlord_email?: string;
  images: PropertyImage[];
  primary_image: string;
  amenities: Amenity[];
  avg_rating: number;
  review_count: number;
  is_saved?: boolean;
}

export interface Review {
  id: number;
  property_id: number;
  student_id: number;
  rating: number;
  comment: string;
  verified_tenant: number;
  moderation_status?: 'visible' | 'hidden';
  created_at: string;
  student_name?: string;
  student_university?: string;
  student_email?: string;
  property_title?: string;
  property_address?: string;
}

export interface Appointment {
  id: number;
  property_id: number;
  student_id: number;
  landlord_id: number;
  visit_date: string;
  visit_time: string;
  notes: string;
  status: 'pending' | 'accepted' | 'rejected' | 'completed' | 'cancelled';
  landlord_response: string;
  created_at: string;
  property_title: string;
  property_address: string;
  monthly_price?: number;
  student_name?: string;
  student_email?: string;
  student_phone?: string;
  student_university?: string;
  landlord_name?: string;
  landlord_business?: string;
  landlord_phone?: string;
}

export interface Message {
  id: number;
  property_id: number;
  sender_id: number;
  receiver_id: number;
  student_id: number;
  landlord_id: number;
  subject: string;
  body: string;
  is_read: number;
  created_at: string;
  property_title: string;
  property_address: string;
  sender_name: string;
  sender_role: UserRole;
  student_name: string;
  student_email: string;
  student_university: string;
  landlord_name: string;
  landlord_business: string;
}

export interface Report {
  id: number;
  property_id: number;
  reporter_id: number;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  admin_notes: string;
  created_at: string;
  property_title: string;
  property_address: string;
  reporter_name: string;
  reporter_email: string;
}
