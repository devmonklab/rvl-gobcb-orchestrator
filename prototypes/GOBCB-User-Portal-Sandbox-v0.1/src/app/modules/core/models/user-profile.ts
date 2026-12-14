import { BooleanInput } from "@angular/cdk/coercion"

export interface UserProfile {
  user_data: UserData
}

export interface UserData {
  nonsensitive_data: NonsensitiveData
  registration_datetime: string
  address: string
  sensitive_data: SensitiveData
  email: string
  name: string
  verified: BooleanInput
  isProfileCompleted: string
  user_id: string
  role: string
  dob: string
  temp_user_id: string
  phone: string
  one_id?: string
  sso_provider?: string
}

export interface NonsensitiveData {
  ekyc: Ekyc
  verification: Verification
}

export interface Ekyc {
  verified: string
  data: string
}

export interface Verification {
  verification_id: string
  verification_type: string
}

export interface SensitiveData {
  ekyc: Ekyc2
  payment: Payment
  verification: Verification2
}

export interface Ekyc2 {
  verified: string
  data: string
}

export interface Payment {
  verified: string
  id: string
}

export interface Verification2 {
  verification_id: string
  verification_type: string
}



export interface UpdateProfile {
  verification_id: string
  verification_type: string
  address: string
  dob: string
}


