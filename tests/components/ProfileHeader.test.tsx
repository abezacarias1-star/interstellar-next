import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import ProfileHeader from '@/components/profile/ProfileHeader'
import { DEFAULT_PROFILE, type Profile } from '@/lib/profile'

interface RenderOpts {
  profile?: Partial<Profile>
  isEditing?: boolean
}

function setup({ profile, isEditing = false }: RenderOpts = {}) {
  const merged: Profile = { ...DEFAULT_PROFILE, ...profile }
  const onEditToggle = vi.fn()
  const onFieldChange = vi.fn()
  const onAvatarSelect = vi.fn()
  const onBannerSelect = vi.fn()

  const utils = render(
    <ProfileHeader
      profile={merged}
      isEditing={isEditing}
      onEditToggle={onEditToggle}
      onFieldChange={onFieldChange}
      onAvatarSelect={onAvatarSelect}
      onBannerSelect={onBannerSelect}
    />,
  )

  return {
    ...utils,
    onEditToggle,
    onFieldChange,
    onAvatarSelect,
    onBannerSelect,
  }
}

describe('ProfileHeader — render', () => {
  it('renders the name, tagline, university, and quick stats', () => {
    setup({
      profile: {
        name: 'Test User',
        tagline: 'My tagline',
        university: 'CSUP',
        gpa: '3.9',
        major: 'CM',
        yearsExp: '4 yrs',
        certs: 'PMP',
      },
    })

    expect(screen.getByRole('heading', { name: 'Test User' })).toBeInTheDocument()
    expect(screen.getByText('My tagline')).toBeInTheDocument()
    // University now appears in multiple places (the dedicated header line
    // plus stat-tile expanded detail strings), so query the canonical
    // element by id rather than a broad regex over the whole document.
    expect(document.getElementById('profileUniversity')).toHaveTextContent(/CSUP/)
    expect(screen.getByText('3.9')).toBeInTheDocument()
    expect(screen.getByText('CM')).toBeInTheDocument()
    expect(screen.getByText('4 yrs')).toBeInTheDocument()
    expect(screen.getByText('PMP')).toBeInTheDocument()
  })
})

describe('ProfileHeader — stat tile expansion', () => {
  it('expanded-tile state defaults to none — clicking the GPA tile expands it', async () => {
    const user = userEvent.setup()
    setup({
      profile: { gpa: '3.9', university: 'CSUP', major: 'CM' },
    })

    const gpaCard = document.getElementById('statCardGPA')!
    expect(gpaCard.getAttribute('data-expanded')).toBeNull()
    expect(gpaCard.getAttribute('aria-expanded')).toBe('false')

    await user.click(gpaCard)
    expect(gpaCard.getAttribute('data-expanded')).toBe('true')
    expect(gpaCard.getAttribute('aria-expanded')).toBe('true')
  })

  it('clicking a second tile collapses the first and opens the second', async () => {
    const user = userEvent.setup()
    setup({ profile: { gpa: '3.9', major: 'CM', university: 'CSUP' } })

    const gpaCard = document.getElementById('statCardGPA')!
    const majorCard = document.getElementById('statCardMajor')!

    await user.click(gpaCard)
    expect(gpaCard.getAttribute('data-expanded')).toBe('true')

    await user.click(majorCard)
    expect(gpaCard.getAttribute('data-expanded')).toBeNull()
    expect(majorCard.getAttribute('data-expanded')).toBe('true')
  })

  it('does not toggle expansion while in edit mode (clicks land in the editable value)', async () => {
    const user = userEvent.setup()
    setup({ isEditing: true, profile: { gpa: '3.9' } })

    const gpaCard = document.getElementById('statCardGPA')!
    // In edit mode the card is no longer keyboard-focusable as a button.
    expect(gpaCard.getAttribute('role')).toBeNull()
    await user.click(gpaCard)
    expect(gpaCard.getAttribute('data-expanded')).toBeNull()
  })
})

describe('ProfileHeader — edit mode toggling', () => {
  it('shows "Edit Profile" label when not editing, and "Save Changes" when editing', () => {
    const { rerender } = setup({ isEditing: false })
    expect(screen.getByRole('button', { name: /edit profile/i })).toBeInTheDocument()

    rerender(
      <ProfileHeader
        profile={DEFAULT_PROFILE}
        isEditing={true}
        onEditToggle={() => {}}
        onFieldChange={() => {}}
        onAvatarSelect={() => {}}
        onBannerSelect={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument()
  })

  it('calls onEditToggle when the edit/save button is clicked', async () => {
    const user = userEvent.setup()
    const { onEditToggle } = setup()

    await user.click(screen.getByRole('button', { name: /edit profile/i }))
    expect(onEditToggle).toHaveBeenCalledTimes(1)
  })

  it('makes name/tagline/status fields contentEditable only in edit mode', () => {
    const { rerender } = setup({ isEditing: false })
    const name = screen.getByRole('heading', { name: DEFAULT_PROFILE.name })
    expect(name.getAttribute('contenteditable')).toBe('false')

    rerender(
      <ProfileHeader
        profile={DEFAULT_PROFILE}
        isEditing={true}
        onEditToggle={() => {}}
        onFieldChange={() => {}}
        onAvatarSelect={() => {}}
        onBannerSelect={() => {}}
      />,
    )
    expect(
      screen.getByRole('heading', { name: DEFAULT_PROFILE.name }).getAttribute('contenteditable'),
    ).toBe('true')
  })
})

describe('ProfileHeader — onFieldChange (save fires update)', () => {
  it('fires onFieldChange("name", value) when the name field blurs in edit mode', () => {
    const { onFieldChange } = setup({ isEditing: true })

    const name = screen.getByRole('heading', { name: DEFAULT_PROFILE.name })
    name.textContent = 'Renamed Person'
    fireEvent.blur(name)

    expect(onFieldChange).toHaveBeenCalledWith('name', 'Renamed Person')
  })

  it('fires onFieldChange for stat-card fields (gpa, major, yearsExp, certs) on blur', () => {
    const { onFieldChange } = setup({ isEditing: true })

    const gpa = document.getElementById('statGPA')!
    gpa.textContent = '3.99'
    fireEvent.blur(gpa)
    expect(onFieldChange).toHaveBeenCalledWith('gpa', '3.99')

    const major = document.getElementById('statMajor')!
    major.textContent = 'NewMajor'
    fireEvent.blur(major)
    expect(onFieldChange).toHaveBeenCalledWith('major', 'NewMajor')

    const exp = document.getElementById('statYearsExp')!
    exp.textContent = '5 yrs'
    fireEvent.blur(exp)
    expect(onFieldChange).toHaveBeenCalledWith('yearsExp', '5 yrs')

    const certs = document.getElementById('statCerts')!
    certs.textContent = 'OSHA 30'
    fireEvent.blur(certs)
    expect(onFieldChange).toHaveBeenCalledWith('certs', 'OSHA 30')
  })

  it('passes empty string when the field is cleared', () => {
    const { onFieldChange } = setup({ isEditing: true })
    const tagline = screen.getByText(DEFAULT_PROFILE.tagline)
    tagline.textContent = ''
    fireEvent.blur(tagline)
    expect(onFieldChange).toHaveBeenCalledWith('tagline', '')
  })
})

describe('ProfileHeader — file uploads', () => {
  it('calls onAvatarSelect with a File when one is selected', () => {
    const { onAvatarSelect } = setup()
    const file = new File(['a'], 'avatar.png', { type: 'image/png' })
    const input = document.getElementById('avatarUpload') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })
    expect(onAvatarSelect).toHaveBeenCalledWith(file)
  })

  it('calls onBannerSelect with a File when one is selected', () => {
    const { onBannerSelect } = setup()
    const file = new File(['b'], 'banner.png', { type: 'image/png' })
    const input = document.getElementById('bannerUpload') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })
    expect(onBannerSelect).toHaveBeenCalledWith(file)
  })

  it('does not call the handler when no file is selected', () => {
    const { onAvatarSelect } = setup()
    const input = document.getElementById('avatarUpload') as HTMLInputElement
    fireEvent.change(input, { target: { files: [] } })
    expect(onAvatarSelect).not.toHaveBeenCalled()
  })
})

describe('ProfileHeader — strength ring', () => {
  it('shows 100% when all strength fields are completed', () => {
    setup({
      profile: {
        name: 'Real Name',
        bio: 'A long enough bio that exceeds the sixty character minimum count for strength.',
        statusText: 'New status',
        technicalSkills: [
          { name: 'A', level: 1 },
          { name: 'B', level: 1 },
          { name: 'C', level: 1 },
          { name: 'D', level: 1 },
        ],
        certs: 'My Cert',
        tagline: 'A custom tagline that is long enough',
      },
    })
    expect(screen.getByText('100%')).toBeInTheDocument()
  })
})
