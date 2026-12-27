/** Price check answer, in the shape the live server sends. */
export const preview = ({ price = {}, plan = {}, rooms = 1 } = {}) => ({
  hotelPreview: {
    hotel: { name: "Hotel One", city: "Dalhousie", image: "https://x.test/a.jpg" },
    stayDetails: {
      checkIn: { time: "After 14:00" },
      checkOut: { time: "Before 10:00" },
      nights: 2,
      occupancy: { effectiveRooms: rooms },
    },
    roomSummaries: [
      {
        roomName: "Deluxe",
        ratePlan: {
          inclusions: ["Breakfast"],
          refundable: true,
          cancellationText: "Free cancellation till 3 days before check-in.",
          cancellationSlabs: [
            { fromHours: 0, toHours: 72, penaltyType: "PERCENTAGE", penaltyValue: 100 },
            { fromHours: 72, toHours: 9999, penaltyType: "PERCENTAGE", penaltyValue: 0 },
          ],
          noShowPenaltyType: "NONE",
          ...plan,
        },
      },
    ],
    priceBreakup: { basePrice: 10000, discount: 1000, hotelGst: 450, serviceFee: 0, finalPrice: 9450, ...price },
  },
});
