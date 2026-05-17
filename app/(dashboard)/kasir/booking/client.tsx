"use client";

import { Calendar, Clock, Search, Plus, User, X, Check, XCircle, RefreshCw } from "lucide-react";
import { useState, useTransition, useEffect } from "react";
import Modal from "@/components/ui/Modal";
import { createBooking, cancelBooking, checkInBooking } from "@/app/actions/booking";
import { useRouter } from "next/navigation";

export default function BookingClient({ initialBookings, rooms }: { initialBookings: any[], rooms: any[] }) {
    const [bookings, setBookings] = useState(initialBookings);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [selectedBooking, setSelectedBooking] = useState<any>(null);
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    // Form State
    const [formData, setFormData] = useState({
        customerName: "",
        phone: "",
        date: new Date().toISOString().split('T')[0],
        time: "14:00",
        duration: 2,
        roomId: ""
    });

    useEffect(() => {
        setBookings(initialBookings);
    }, [initialBookings]);

    const handleCreateBooking = (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            const dateObj = new Date(formData.date);
            await createBooking({
                customerName: formData.customerName,
                phone: formData.phone,
                bookingDate: dateObj,
                time: formData.time,
                duration: Number(formData.duration),
                roomId: formData.roomId || undefined
            });
            setIsAddOpen(false);
            setFormData({ ...formData, customerName: "", phone: "" }); // Reset some fields
            router.refresh();
        });
    };

    const handleCancel = (id: number) => {
        startTransition(async () => {
            await cancelBooking(id);
            setSelectedBooking(null);
            router.refresh();
        });
    };

    const handleCheckIn = (id: number) => {
        startTransition(async () => {
            await checkInBooking(id);
            setSelectedBooking(null);
            router.refresh();
        });
    };

    return (
        <div className="p-8 h-full flex flex-col overflow-y-auto w-full">
            <header className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-3xl font-bold text-white">Room Bookings</h2>
                    <p className="text-gray-400">Manage reservations and schedules</p>
                </div>
                <button
                    onClick={() => setIsAddOpen(true)}
                    className="bg-violet-600 hover:bg-violet-700 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-colors"
                >
                    <Plus size={20} /> New Reservation
                </button>
            </header>

            {/* Date Filter & Search */}
            <div className="flex gap-4 mb-6">
                <div className="bg-[#1a1a20] border border-white/10 rounded-xl p-3 flex items-center gap-3 text-white flex-1 max-w-xs">
                    <Calendar size={20} className="text-gray-400" />
                    <span className="font-medium">All Bookings</span>
                </div>
                <div className="bg-[#1a1a20] border border-white/10 rounded-xl p-3 flex items-center gap-3 text-white flex-1">
                    <Search size={20} className="text-gray-400" />
                    <input type="text" placeholder="Search customer or phone..." className="bg-transparent focus:outline-none w-full placeholder:text-gray-600" />
                </div>
            </div>

            {/* Bookings List */}
            <div className="space-y-4 pb-20">
                {bookings.length === 0 ? (
                    <div className="text-center text-gray-500 py-10">No bookings found</div>
                ) : (
                    bookings.map((booking) => (
                        <div key={booking.id} className="bg-[#1a1a20] border border-white/10 rounded-2xl p-6 flex items-center justify-between hover:border-violet-500/50 transition-colors group">
                            <div className="flex items-center gap-8">
                                <div className="bg-white/5 p-4 rounded-xl text-center min-w-[100px]">
                                    <div className="flex items-center justify-center gap-2 text-violet-400 font-bold mb-1">
                                        <Clock size={16} />
                                        {booking.time}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                        {new Date(booking.date).toLocaleDateString()}
                                    </div>
                                </div>

                                <div>
                                    <h3 className="text-xl font-bold text-white mb-1 flex items-center gap-3">
                                        {booking.customer}
                                        {booking.room && (
                                            <span className="text-xs font-normal bg-white/10 px-2 py-1 rounded text-gray-400">
                                                {booking.room.name} ({booking.room.type})
                                            </span>
                                        )}
                                    </h3>
                                    <div className="flex items-center gap-4 text-sm text-gray-500">
                                        <span className="flex items-center gap-1"><User size={14} /> {booking.phone}</span>
                                        <span className="text-gray-600">•</span>
                                        <span>{booking.duration} Hours</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-6">
                                <div className={`px-4 py-2 rounded-lg text-sm font-bold ${booking.status === "UPCOMING" ? "bg-blue-500/10 text-blue-500" :
                                        booking.status === "CHECKED_IN" ? "bg-green-500/10 text-green-500" :
                                            booking.status === "CANCELLED" ? "bg-red-500/10 text-red-500" :
                                                "bg-yellow-500/10 text-yellow-500"
                                    }`}>
                                    {booking.status}
                                </div>
                                <div className="text-right">
                                    <div className="text-sm text-gray-400">Deposit</div>
                                    <div className={booking.deposit === "Paid" ? "text-green-500 font-bold" : "text-yellow-500 font-bold"}>{booking.deposit}</div>
                                </div>
                                <button
                                    onClick={() => setSelectedBooking(booking)}
                                    className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-white"
                                >
                                    Details
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* New Reservation Modal */}
            <Modal
                isOpen={isAddOpen}
                onClose={() => setIsAddOpen(false)}
                title="New Reservation"
            >
                <form className="space-y-4" onSubmit={handleCreateBooking}>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Customer Name</label>
                            <input
                                value={formData.customerName}
                                onChange={e => setFormData({ ...formData, customerName: e.target.value })}
                                type="text" placeholder="John Doe" className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500" required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Phone Number</label>
                            <input
                                value={formData.phone}
                                onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                type="text" placeholder="0812..." className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500" required
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Date</label>
                            <input
                                value={formData.date}
                                onChange={e => setFormData({ ...formData, date: e.target.value })}
                                type="date" className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500" required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Time</label>
                            <input
                                value={formData.time}
                                onChange={e => setFormData({ ...formData, time: e.target.value })}
                                type="time" className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500" required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-bold text-gray-400">Duration</label>
                            <select
                                value={formData.duration}
                                onChange={e => setFormData({ ...formData, duration: Number(e.target.value) })}
                                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                            >
                                <option value={1}>1 Hour</option>
                                <option value={2}>2 Hours</option>
                                <option value={3}>3 Hours</option>
                                <option value={4}>4 Hours</option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-400">Select Room (Optional)</label>
                        <select
                            value={formData.roomId}
                            onChange={e => setFormData({ ...formData, roomId: e.target.value })}
                            className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:border-violet-500"
                        >
                            <option value="">Any Available Room</option>
                            {rooms.map(room => (
                                <option key={room.id} value={room.id}>{room.name} ({room.type}) - {room.status}</option>
                            ))}
                        </select>
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button type="button" onClick={() => setIsAddOpen(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold transition-colors">Cancel</button>
                        <button type="submit" disabled={isPending} className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold transition-colors shadow-lg shadow-violet-600/20">
                            {isPending ? "Saving..." : "Confirm Booking"}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Booking Details Modal */}
            {selectedBooking && (
                <Modal
                    isOpen={!!selectedBooking}
                    onClose={() => setSelectedBooking(null)}
                    title="Booking Details"
                >
                    <div className="space-y-6">
                        <div className="bg-white/5 p-4 rounded-xl border border-white/10 flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-bold text-white">{selectedBooking.customer}</h3>
                                <p className="text-gray-400 text-sm">{selectedBooking.phone}</p>
                            </div>
                            <div className="text-right">
                                <div className="text-violet-400 font-bold">{selectedBooking.room?.name || 'Any Room'}</div>
                                <div className="text-gray-500 text-sm">{selectedBooking.room?.type}</div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between p-3 bg-black/20 rounded-lg">
                                <span className="text-gray-400">Time</span>
                                <span className="text-white font-mono">{selectedBooking.time} ({selectedBooking.duration}h)</span>
                            </div>
                            <div className="flex justify-between p-3 bg-black/20 rounded-lg">
                                <span className="text-gray-400">Status</span>
                                <span className="font-bold text-white">{selectedBooking.status}</span>
                            </div>
                        </div>

                        <div className="pt-2 flex gap-3">
                            {selectedBooking.status === "UPCOMING" && (
                                <>
                                    <button
                                        onClick={() => handleCancel(selectedBooking.id)}
                                        disabled={isPending}
                                        className="flex-1 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl font-bold transition-colors border border-red-500/20 flex items-center justify-center gap-2"
                                    >
                                        <XCircle size={18} /> Cancel
                                    </button>
                                    <button
                                        onClick={() => handleCheckIn(selectedBooking.id)}
                                        disabled={isPending}
                                        className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold transition-colors shadow-lg shadow-green-600/20 flex items-center justify-center gap-2"
                                    >
                                        <Check size={18} /> Check In
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    );
}
