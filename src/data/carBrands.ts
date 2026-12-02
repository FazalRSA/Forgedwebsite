/**
 * The car makes shown under "Forged wheels also for" on each Sixnine series page (BrandRevolver.tsx).
 * Requested by the owner on 2 December 2026: Audi, Ferrari, Lamborghini, Porsche, Volkswagen and
 * Mercedes-Benz. A make names the cars a visitor drives; it is not a fitment promise. Every enquiry
 * still has the shop confirm size, bolt pattern and offset for the exact car.
 *
 * `logo` is a file under public/images/car-brands/, supplied by the owner. A make without one shows
 * its name instead until the owner sends the logo; never draw or trace a maker's logo.
 */
export interface CarBrand {
  id: string;
  name: string;
  /** Public path of the owner-supplied logo, or undefined to show the name. */
  logo?: string;
  /** The glow on hover and in the selector: a screen colour, not a paint code. */
  accent: string;
  /** Bento tile shape from tablet width: wide spans two columns, tall spans two rows. */
  shape: 'wide' | 'tall';
}

export const CAR_BRANDS: readonly CarBrand[] = [
  { id: 'audi', name: 'Audi', logo: '/images/car-brands/audi.webp', accent: '#E3E3E6', shape: 'wide' },
  { id: 'ferrari', name: 'Ferrari', logo: '/images/car-brands/ferrari.webp', accent: '#FFD200', shape: 'tall' },
  { id: 'lamborghini', name: 'Lamborghini', logo: '/images/car-brands/lamborghini.webp', accent: '#D6A536', shape: 'tall' },
  { id: 'porsche', name: 'Porsche', logo: '/images/car-brands/porsche.webp', accent: '#D5203A', shape: 'wide' },
  { id: 'volkswagen', name: 'Volkswagen', accent: '#5B9DFF', shape: 'wide' },
  { id: 'mercedes-benz', name: 'Mercedes-Benz', accent: '#C9CED6', shape: 'wide' },
];
