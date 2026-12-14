export interface User {
    user_data: UserData
}

export interface UserData {
    registration_datetime: string
    address: string
    email: string
    ekyc: Ekyc
    verified: boolean
    name: string
    user_id: string
    role: string
    dob: string
    verification_type: string
    payment: Payment
    temp_user_id: string
    phone: string
    verification_id: string
}

export interface Ekyc {
    verified: string
    data: string
}

export interface Payment {
    verified: string
    id: string
}
